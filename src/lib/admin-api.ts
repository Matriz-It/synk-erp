import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { ApiError } from './api'
import { ADMIN_COOKIE, ADMIN_EXPIRED_PATH } from './session-cookies'
import type { BillingCycle, PlanLimits, PlanView, Usage } from './plans'

/**
 * Cliente da API para o painel do dono da plataforma. Usa o cookie
 * `synk_admin` (token próprio do painel), nunca a sessão das empresas.
 * Só roda no servidor.
 */
const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/v1'

// ── Tipos ──────────────────────────────────────────────────────────────────

export type TenantBillingState = 'trial' | 'em_dia' | 'vencida' | 'bloqueada' | 'gratuito' | 'isenta' | 'inativa'
export type FaturaStatus = 'pendente' | 'pago' | 'cancelado'
export type FaturaFilter = 'pendente' | 'vencida' | 'pago' | 'cancelado'

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface AdminTenant {
  id: string
  name: string
  document: string | null
  segmento: string | null
  planCode: string
  planName: string
  billingCycle: BillingCycle
  /** Preço efetivo por mês (0 nas filhas: a cobrança é na principal). */
  planPrice: number
  negotiatedPrice: boolean
  billingExempt: boolean
  parent: { id: string; name: string } | null
  /** Empresas incluídas no plano desta (só na principal) */
  children: { id: string; name: string }[]
  status: string
  state: TenantBillingState
  trialEndsAt: string | null
  createdAt: string
  users: number
  owner: { name: string; email: string } | null
  pendingAmount: number
  oldestDue: string | null
  overdueDays: number
  lastPaymentAt: string | null
  lastPaymentValue: number | null
}

export interface AdminOverview {
  generatedAt: string
  tenants: { total: number; byState: Record<TenantBillingState, number> }
  users: { total: number; active: number }
  mrr: number
  trialPotential: number
  revenue: { currentMonth: number; previousMonth: number }
  receivables: {
    upcoming: { count: number; amount: number }
    overdue: { count: number; amount: number }
  }
  byPlan: { plan: string; name: string; active: boolean; tenants: number; paying: number; revenue: number }[]
  monthly: { month: string; revenue: number; payments: number; signups: number }[]
  recentPayments: {
    id: string
    numero: number
    tenant: { id: string; name: string }
    pagoEm: string | null
    valor: number
    viaMercadoPago: boolean
  }[]
  attention: AdminTenant[]
  recentTenants: AdminTenant[]
}

export interface AdminUser {
  id: string
  name: string
  email: string
  role: string
  status: string
  createdAt: string
  tenant: { id: string; name: string } | null
  extraCompanies: number
}

export interface AdminFatura {
  id: string
  numero: number
  tenant: { id: string; name: string }
  cicloInicio: string
  cicloFim: string
  vencimento: string
  valor: number
  status: FaturaStatus
  overdueDays: number
  pagoEm: string | null
  valorPago: number | null
  viaMercadoPago: boolean
}

export type AdminPlan = PlanView & { tenants: number }

export interface AdminTenantDetail {
  tenant: AdminTenant
  group: { id: string; name: string; isRoot: boolean }[]
  subscription: {
    planCode: string
    billingCycle: BillingCycle
    customMonthlyPrice: number | null
    customLimits: Partial<PlanLimits> | null
    billingExempt: boolean
    trialEndsAt: string | null
    monthlyPrice: number
    cycleTotal: number
  }
  plan: PlanView
  limits: PlanLimits
  usage: Usage
  faturas: (Omit<AdminFatura, 'tenant'> & { planCode: string | null; billingCycle: BillingCycle | null })[]
  plans: PlanView[]
}

export interface PlanPayload {
  code?: string
  name?: string
  description?: string
  sortOrder?: number
  active?: boolean
  highlight?: boolean
  isCustom?: boolean
  priceMonthly?: number | null
  priceSemiannual?: number | null
  priceAnnual?: number | null
  limits?: PlanLimits
  features?: string[]
}

export interface TenantBillingPayload {
  planCode?: string
  billingCycle?: BillingCycle
  customMonthlyPrice?: number | null
  customLimits?: Partial<PlanLimits> | null
  billingExempt?: boolean
  trialEndsAt?: string | null
}

// ── Requisições ────────────────────────────────────────────────────────────

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value
  if (!token) redirect(ADMIN_EXPIRED_PATH)

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...init?.headers },
    cache: 'no-store',
  })
  if (res.status === 401) redirect(ADMIN_EXPIRED_PATH)
  if (!res.ok) {
    const payload = await res.json().catch(() => ({})) as { message?: string | string[] }
    const message = Array.isArray(payload.message) ? payload.message[0] : payload.message
    throw new ApiError(res.status, message ?? 'Erro na requisição')
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

function qs(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') search.set(k, String(v))
  }
  const s = search.toString()
  return s ? `?${s}` : ''
}

export function getAdminOverview() {
  return adminFetch<AdminOverview>('/admin/overview')
}

export function listAdminTenants(params: { q?: string; state?: string; page?: number }) {
  return adminFetch<Paged<AdminTenant> & { counts: Record<'all' | TenantBillingState, number> }>(
    `/admin/tenants${qs(params)}`,
  )
}

export function listAdminUsers(params: { q?: string; page?: number }) {
  return adminFetch<Paged<AdminUser>>(`/admin/users${qs(params)}`)
}

export function listAdminFaturas(params: { q?: string; status?: string; page?: number }) {
  return adminFetch<Paged<AdminFatura> & { counts: Record<'all' | FaturaFilter, number> }>(
    `/admin/faturas${qs(params)}`,
  )
}

export function listAdminPlans() {
  return adminFetch<AdminPlan[]>('/admin/plans')
}

export function createAdminPlan(payload: PlanPayload) {
  return adminFetch<PlanView>('/admin/plans', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateAdminPlan(code: string, payload: PlanPayload) {
  return adminFetch<PlanView>(`/admin/plans/${encodeURIComponent(code)}`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function getAdminTenant(id: string) {
  return adminFetch<AdminTenantDetail>(`/admin/tenants/${encodeURIComponent(id)}`)
}

export function updateAdminTenantBilling(id: string, payload: TenantBillingPayload) {
  return adminFetch<AdminTenantDetail>(`/admin/tenants/${encodeURIComponent(id)}/billing`, {
    method: 'PATCH', body: JSON.stringify(payload),
  })
}

export interface DeletedTenantSummary {
  tenants: { id: string; name: string }[]
  usersDeleted: number
  usersKept: number
}

export function deleteAdminTenant(id: string, confirmName: string) {
  return adminFetch<DeletedTenantSummary>(`/admin/tenants/${encodeURIComponent(id)}`, {
    method: 'DELETE', body: JSON.stringify({ confirmName }),
  })
}

export function deleteAdminUser(id: string) {
  return adminFetch<void>(`/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function markAdminFaturaPaid(id: string) {
  return adminFetch<unknown>(`/admin/faturas/${id}/marcar-pago`, { method: 'POST', body: '{}' })
}

/** Login: não usa o cookie (ainda não existe). */
export async function requestAdminLogin(email: string, password: string) {
  const res = await fetch(`${API_URL}/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    cache: 'no-store',
  })
  if (!res.ok) {
    const payload = await res.json().catch(() => ({})) as { message?: string | string[] }
    const message = Array.isArray(payload.message) ? payload.message[0] : payload.message
    throw new ApiError(res.status, message ?? 'Erro ao entrar')
  }
  return res.json() as Promise<{ token: string; expiresAt: string }>
}
