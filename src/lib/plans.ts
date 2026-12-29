/**
 * Tipos e formatação dos planos (catálogo vem da API: GET /plans).
 * Usado pela landing, pela tela Configurações → Plano e pelo painel admin.
 */

export type BillingCycle = 'mensal' | 'semestral' | 'anual'

export interface PlanLimits {
  ordersPerMonth: number | null
  marketplaceStores: number | null
  companies: number | null
  subaccounts: number | null
  mediaStorageMb: number | null
  nfeStorageMb: number | null
}

export interface PlanView {
  code: string
  name: string
  description: string
  sortOrder: number
  active: boolean
  highlight: boolean
  isCustom: boolean
  /** Preço por mês em cada ciclo; null = ciclo não oferecido. */
  prices: Record<BillingCycle, number | null>
  limits: PlanLimits
  features: string[]
}

/** Uso atual dos limites que o sistema mede. */
export interface Usage {
  ordersPerMonth: number
  marketplaceStores: number
  companies: number
  subaccounts: number
}

export const CYCLES: BillingCycle[] = ['mensal', 'semestral', 'anual']

export const CYCLE_LABEL: Record<BillingCycle, string> = {
  mensal: 'Mensal',
  semestral: '6 meses',
  anual: 'Anual',
}

export const CYCLE_MONTHS: Record<BillingCycle, number> = { mensal: 1, semestral: 6, anual: 12 }

/** Linhas de limite na ordem de exibição. */
export const LIMIT_ROWS: { key: keyof PlanLimits; label: (n: number) => string; storage?: boolean }[] = [
  { key: 'ordersPerMonth',    label: (n) => (n === 1 ? 'pedido / mês' : 'pedidos / mês') },
  { key: 'marketplaceStores', label: (n) => (n === 1 ? 'loja de marketplace' : 'lojas de marketplace') },
  { key: 'companies',         label: (n) => (n === 1 ? 'empresa (CNPJ)' : 'empresas (CNPJ)') },
  { key: 'subaccounts',       label: (n) => (n === 1 ? 'subconta' : 'subcontas') },
  { key: 'mediaStorageMb',    label: () => 'de banco de mídias', storage: true },
  { key: 'nfeStorageMb',      label: () => 'de espaço para NF-e', storage: true },
]

export const LIMIT_TITLE: Record<keyof PlanLimits, string> = {
  ordersPerMonth: 'Pedidos por mês',
  marketplaceStores: 'Lojas de marketplace',
  companies: 'Empresas (CNPJ)',
  subaccounts: 'Subcontas',
  mediaStorageMb: 'Banco de mídias (MB)',
  nfeStorageMb: 'Espaço de NF-e (MB)',
}

const int = new Intl.NumberFormat('pt-BR')

export function formatStorage(mb: number) {
  return mb >= 1024 && mb % 1024 === 0 ? `${mb / 1024} GB` : mb >= 1024 ? `${(mb / 1024).toFixed(1).replace('.', ',')} GB` : `${mb} MB`
}

/** "6.000 pedidos / mês", "5 GB de banco de mídias", "Subcontas ilimitadas"… */
export function formatLimit(row: (typeof LIMIT_ROWS)[number], value: number | null) {
  if (value === null) return `${LIMIT_TITLE[row.key].replace(/ \(MB\)$/, '')}: ilimitado`
  if (row.storage) return `${formatStorage(value)} ${row.label(value)}`
  return `${int.format(value)} ${row.label(value)}`
}

const brl0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const brl2 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatPrice = (v: number) => (Number.isInteger(v) ? brl0 : brl2).format(v)

export function offeredCycles(plan: PlanView): BillingCycle[] {
  return CYCLES.filter((c) => plan.prices[c] !== null)
}

/** Ciclo mostrado por padrão: o mais barato por mês (geralmente o anual). */
export function defaultCycle(plan: PlanView): BillingCycle | null {
  const offered = offeredCycles(plan)
  if (offered.length === 0) return null
  return offered.reduce((best, c) => (plan.prices[c]! < plan.prices[best]! ? c : best))
}

/** Preço "cheio" para riscar: o maior preço por mês entre os ciclos oferecidos. */
export function listPrice(plan: PlanView, cycle: BillingCycle): number | null {
  const max = Math.max(...offeredCycles(plan).map((c) => plan.prices[c]!))
  const current = plan.prices[cycle]
  return current !== null && max > current ? max : null
}

/** Economia no ciclo, em reais, frente ao preço cheio. */
export function cycleSavings(plan: PlanView, cycle: BillingCycle): number {
  const full = listPrice(plan, cycle)
  const current = plan.prices[cycle]
  if (full === null || current === null) return 0
  return Math.round((full - current) * CYCLE_MONTHS[cycle])
}

export function isFree(plan: PlanView) {
  return !plan.isCustom && offeredCycles(plan).every((c) => plan.prices[c] === 0)
}
