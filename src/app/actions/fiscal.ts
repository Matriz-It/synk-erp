'use server'

import { redirect } from 'next/navigation'
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, apiPut } from '@/lib/api'
import { SESSION_EXPIRED_PATH } from '@/lib/session-cookies'
import type { GroupCompany } from './integrations'

export type Crt = '1' | '2' | '3' | '4'
export type ProductValueMode = 'nfe_total' | 'listing' | 'product'

export interface FiscalStore {
  key: string
  integrationId: string | null
  companyId: string | null
  platform: string
  name: string
  companyName: string
  productValue?: ProductValueMode
  fiscalAccountId?: string | null
  fiscalAccountName?: string | null
}

export interface FiscalAccount {
  id: string
  razaoSocial: string
  nomeFantasia: string | null
  cnpj: string
  tipo: 'matriz' | 'filial'
  crt: Crt
  ie: string
  im: string | null
  email: string
  telefone: string | null
  ibsCbs: boolean
  cep: string
  logradouro: string
  numero: string
  complemento: string | null
  bairro: string
  cidade: string
  uf: string
  codigoMunicipio: string | null
  ambiente: 'homologacao' | 'producao'
  nfeSerie: number
  nfeProximoNumero: number
  nfceSerie: number
  nfceProximoNumero: number
  nfceCscId: string | null
  companyId: string | null
  defaultTaxClassId: string | null
  defaultTaxClass: { id: string; codigo: number; nome: string; regime: string } | null
  certificate: { subject: string | null; cnpj: string | null; validFrom: string; validTo: string; expired: boolean } | null
  active: boolean
  stores: FiscalStore[]
  issues: string[]
  createdAt: string
  /** Só no detalhe */
  logo?: string | null
  hasNfceCsc?: boolean
}

export interface TaxClass {
  id: string
  codigo: number
  nome: string
  regime: 'simples' | 'normal'
  naturezaOperacao: string
  cfopEstadual: string
  cfopInterestadual: string
  origem: string
  icmsCst: string
  icmsAliquota: number
  pisCst: string
  pisAliquota: number
  cofinsCst: string
  cofinsAliquota: number
  ipiCst: string | null
  ipiAliquota: number
  infoComplementar: string | null
  accounts?: number
}

export interface FiscalSettings {
  autoIssueOnPaid: boolean
  sendToMarketplace: boolean
  emailBuyer: boolean
  danfeFormat: 'retrato' | 'simplificado'
  defaultInfo: string
  minOrderValue: number
}

export type FiscalAccountPayload = Partial<Omit<FiscalAccount,
  'id' | 'defaultTaxClass' | 'certificate' | 'stores' | 'issues' | 'createdAt' | 'hasNfceCsc'>> & { nfceCsc?: string | null }

type Result<T> = T | { error: string }

async function run<T>(fn: () => Promise<T>, fallback: string): Promise<Result<T>> {
  try {
    return await fn()
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return { error: err instanceof ApiError ? err.message : fallback }
  }
}

export async function listFiscalAccountsAction(): Promise<{ companies: GroupCompany[]; accounts: FiscalAccount[] }> {
  try {
    return await apiGet('/fiscal/accounts')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return { companies: [], accounts: [] }
  }
}

export async function getFiscalAccountAction(id: string): Promise<FiscalAccount | null> {
  try {
    return await apiGet<FiscalAccount>(`/fiscal/accounts/${id}`)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return null
  }
}

export async function createFiscalAccountAction(payload: FiscalAccountPayload) {
  return run(() => apiPost<FiscalAccount>('/fiscal/accounts', payload), 'Não foi possível criar a conta.')
}

export async function updateFiscalAccountAction(id: string, payload: FiscalAccountPayload) {
  return run(() => apiPatch<FiscalAccount>(`/fiscal/accounts/${id}`, payload), 'Não foi possível salvar.')
}

export async function deleteFiscalAccountAction(id: string) {
  return run(async () => { await apiDelete(`/fiscal/accounts/${id}`); return { ok: true } }, 'Não foi possível excluir.')
}

export async function uploadCertificateAction(id: string, pfxBase64: string, password: string) {
  return run(() => apiPut<FiscalAccount>(`/fiscal/accounts/${id}/certificate`, { pfxBase64, password }), 'Não foi possível enviar o certificado.')
}

export async function removeCertificateAction(id: string) {
  return run(async () => {
    await apiDelete(`/fiscal/accounts/${id}/certificate`)
    return apiGet<FiscalAccount>(`/fiscal/accounts/${id}`)
  }, 'Não foi possível remover o certificado.')
}

export async function setFiscalStoresAction(
  id: string,
  stores: { integrationId?: string; companyId?: string; productValue: ProductValueMode }[],
) {
  return run(() => apiPut<FiscalAccount>(`/fiscal/accounts/${id}/stores`, { stores }), 'Não foi possível salvar as lojas.')
}

export async function listFiscalStoresAction(): Promise<FiscalStore[]> {
  try {
    return await apiGet<FiscalStore[]>('/fiscal/stores')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return []
  }
}

export async function listTaxClassesAction(): Promise<TaxClass[]> {
  try {
    return await apiGet<TaxClass[]>('/fiscal/tax-classes')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return []
  }
}

export async function saveTaxClassAction(id: string | null, payload: Partial<TaxClass>) {
  return run(
    () => (id ? apiPatch<TaxClass>(`/fiscal/tax-classes/${id}`, payload) : apiPost<TaxClass>('/fiscal/tax-classes', payload)),
    'Não foi possível salvar a classe.',
  )
}

export async function deleteTaxClassAction(id: string) {
  return run(async () => { await apiDelete(`/fiscal/tax-classes/${id}`); return { ok: true } }, 'Não foi possível excluir a classe.')
}

export async function getFiscalSettingsAction(): Promise<FiscalSettings | null> {
  try {
    return await apiGet<FiscalSettings>('/fiscal/settings')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return null
  }
}

export async function saveFiscalSettingsAction(payload: Partial<FiscalSettings>) {
  return run(() => apiPut<FiscalSettings>('/fiscal/settings', payload), 'Não foi possível salvar a configuração.')
}
