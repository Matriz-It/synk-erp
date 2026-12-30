'use server'

import { redirect } from 'next/navigation'
import { SESSION_EXPIRED_PATH } from '@/lib/session-cookies'
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from '@/lib/api'

export type MarketplaceProvider = 'mercado_livre' | 'shopee' | 'tiktok_shop' | 'loja_propria'
export type IntegrationStatus = 'disconnected' | 'connected' | 'error'
export type OrderStatus = 'pendente' | 'em_andamento' | 'entregue' | 'concluido'
export type FreightModality = '0' | '1' | '2' | '3' | '4' | '9'
export type LabelModel = 'etiqueta' | 'etiqueta_declaracao' | 'etiqueta_danfe' | 'etiqueta_danfe_declaracao'

export interface IntegrationSettings {
  // Estoque e preço
  syncStock: boolean
  stockSafetyMargin: number
  syncPrices: boolean
  priceAdjustmentPercent: number
  // Pedidos
  importOrders: boolean
  importStatuses: string[]
  closeOrder: boolean
  orderStatusOnImport: OrderStatus | null
  orderStatusOnInvoice: OrderStatus | null
  considerShipping: boolean
  shippingAsSurcharge: boolean
  considerDiscounts: boolean
  sellerUserId: string | null
  // Financeiro
  marketplaceCommissionPercent: number | null
  deductFeesFromFinance: boolean
  // Nota fiscal
  autoIssueNfe: boolean
  sendInvoiceToMarketplace: boolean
  freightModality: FreightModality | null
  // Expedição
  carrier: string | null
  defaultVolumes: number | null
  labelModel: LabelModel
  contentDeclaration: { tradeName: string | null; cnpj: string | null; cep: string | null }
}

export interface GroupCompany { id: string; name: string; document: string | null }

export interface IntegrationAccount {
  id: string
  /** Empresa do grupo dona da loja (recebe pedidos e estoque) */
  companyId: string
  provider: MarketplaceProvider
  description: string
  active: boolean
  status: IntegrationStatus
  shopName: string | null
  /** ID do vendedor/loja na plataforma ("Código da integração") */
  externalShopId: string | null
  /** Site próprio: URL da API da loja */
  apiUrl: string | null
  /** Produtos da loja vinculados a produtos do Synk */
  linkedProducts: number
  /** Primeira sincronização de produtos (null = ainda não feita) */
  productsSyncedAt: string | null
  settings: IntegrationSettings
  connectedAt: string | null
  lastSyncAt: string | null
  lastError: string | null
  createdAt: string
}

export interface MarketplaceCatalogEntry {
  provider: MarketplaceProvider
  name: string
  orderStatuses: { value: string; label: string }[]
  defaultImportStatuses: string[]
}

export interface IntegrationsData {
  catalog: MarketplaceCatalogEntry[]
  /** Empresas do grupo (principal primeiro) */
  companies: GroupCompany[]
  accounts: IntegrationAccount[]
}

export interface SaveIntegrationPayload {
  description: string
  active: boolean
  settings: IntegrationSettings
  /** Só na criação: empresa dona da loja */
  companyId?: string
}

type ActionError = { error: string }

function toError(err: unknown, fallback: string): ActionError {
  if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
  // 4xx e 501 (loja ainda sem conexão disponível) trazem mensagem para o usuário
  if (err instanceof ApiError && (err.status < 500 || err.status === 501)) return { error: err.message }
  return { error: fallback }
}

export async function listIntegrationsAction(): Promise<IntegrationsData> {
  try {
    return await apiGet<IntegrationsData>('/integrations')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return { catalog: [], companies: [], accounts: [] }
  }
}

export async function createIntegrationAction(
  provider: MarketplaceProvider,
  payload: SaveIntegrationPayload,
): Promise<IntegrationAccount | ActionError> {
  try {
    return await apiPost<IntegrationAccount>('/integrations', { provider, ...payload })
  } catch (err) {
    return toError(err, 'Erro ao criar a conta. Tente novamente.')
  }
}

export async function updateIntegrationAction(
  id: string,
  payload: Partial<SaveIntegrationPayload>,
): Promise<IntegrationAccount | ActionError> {
  try {
    return await apiPatch<IntegrationAccount>(`/integrations/${id}`, payload)
  } catch (err) {
    return toError(err, 'Erro ao salvar a conta. Tente novamente.')
  }
}

export async function removeIntegrationAction(id: string): Promise<ActionError | undefined> {
  try {
    await apiDelete(`/integrations/${id}`)
  } catch (err) {
    return toError(err, 'Erro ao excluir a conta. Tente novamente.')
  }
}

/** Inicia a conexão (OAuth): devolve a URL de login da loja. Shopee e TikTok ainda respondem 501. */
export async function connectIntegrationAction(
  id: string,
): Promise<{ authorizationUrl: string } | ActionError> {
  try {
    return await apiPost<{ authorizationUrl: string }>(`/integrations/${id}/connect`, {})
  } catch (err) {
    return toError(err, 'Erro ao conectar a conta. Tente novamente.')
  }
}

export interface StoreConnection {
  account: IntegrationAccount
  storeName: string
  /** Conectou, mas algo pede atenção (ex.: avisos automáticos não entregues) */
  warning: string | null
}

/** Site próprio: conecta pela URL da API de integração e pela chave gerada no painel da loja. */
export async function connectStoreAction(
  id: string,
  apiUrl: string,
  apiKey: string,
): Promise<StoreConnection | ActionError> {
  try {
    return await apiPost<StoreConnection>(`/integrations/${id}/store-connection`, { apiUrl, apiKey })
  } catch (err) {
    return toError(err, 'Erro ao conectar a loja. Tente novamente.')
  }
}

export interface ProductImportSummary {
  storeProducts: number
  kits: number
  linked: number
  created: number
  stockAdjusted: number
  conflicts: string[]
  errors: { sku: string; message: string }[]
  stockManaged: boolean
  stockError: string | null
  /** Mercado Livre: anúncios no Full */
  full?: number
}

/** Site próprio: vincula os produtos da loja pelo SKU e passa o estoque para o Synk. */
export async function syncStoreProductsAction(
  id: string,
  stockSource: 'store' | 'synk',
): Promise<{ account: IntegrationAccount; summary: ProductImportSummary } | ActionError> {
  try {
    return await apiPost<{ account: IntegrationAccount; summary: ProductImportSummary }>(
      `/integrations/${id}/sync-products`, { stockSource },
    )
  } catch (err) {
    return toError(err, 'Erro ao sincronizar os produtos. Tente novamente.')
  }
}

export async function disconnectIntegrationAction(id: string): Promise<IntegrationAccount | ActionError> {
  try {
    return await apiPost<IntegrationAccount>(`/integrations/${id}/disconnect`, {})
  } catch (err) {
    return toError(err, 'Erro ao desconectar a conta. Tente novamente.')
  }
}
