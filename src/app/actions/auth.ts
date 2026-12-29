'use server'

import { redirect } from 'next/navigation'
import { SESSION_EXPIRED_PATH } from '@/lib/session-cookies'
import { apiGet, apiPost, ApiError } from '@/lib/api'
import { createSession, deleteSession } from '@/lib/session'

export interface MeData {
  user: { id: string; name: string; email: string; role: string; document: string | null }
  tenant: {
    id: string
    name: string; document: string | null; plan: string; planName: string; segmento: string | null
    trialEndsAt: string | null
    billingBlocked: boolean
  }
}

export async function getMeAction(): Promise<MeData | null> {
  try {
    return await apiGet<MeData>('/auth/me')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return null
  }
}

interface AuthTokens {
  accessToken: string
  refreshToken: string
}

export async function loginAction(
  identifier: string,
  password: string,
): Promise<{ error: string } | undefined> {
  try {
    const data = await apiPost<AuthTokens>('/auth/login', { identifier, password })
    await createSession(data.accessToken, data.refreshToken)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return { error: 'E-mail ou senha incorretos' }
    }
    return { error: 'Erro ao fazer login. Tente novamente.' }
  }
  redirect('/dashboard')
}

export async function registerAction(payload: {
  tenantName: string
  tenantDocument?: string
  tenantSegment?: string
  adminName: string
  adminEmail: string
  adminPassword: string
  adminDocument?: string
}): Promise<{ error: string } | undefined> {
  try {
    const data = await apiPost<AuthTokens>('/auth/register', payload)
    await createSession(data.accessToken, data.refreshToken)
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 409) return { error: err.message }
      if (err.status === 400) return { error: err.message }
    }
    return { error: 'Erro ao criar conta. Tente novamente.' }
  }
  redirect('/dashboard')
}

// ── Empresas (seletor de empresa do dashboard) ──────────────────

export interface CompanySummary {
  id: string
  name: string
  document: string | null
  segmento: string | null
  plan: string
  role: string
  active: boolean
}

export async function listCompaniesAction(): Promise<CompanySummary[]> {
  try {
    return await apiGet<CompanySummary[]>('/auth/companies')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return []
  }
}

/**
 * Troca a empresa ativa: a API emite tokens novos para a empresa escolhida
 * e eles substituem a sessão atual. O redirecionamento fica com o cliente.
 */
export async function switchCompanyAction(tenantId: string): Promise<{ error: string } | undefined> {
  try {
    const data = await apiPost<AuthTokens>('/auth/switch-company', { tenantId })
    await createSession(data.accessToken, data.refreshToken)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    if (err instanceof ApiError && err.status === 403) return { error: err.message }
    return { error: 'Não foi possível trocar de empresa. Tente novamente.' }
  }
}

/** Cria uma empresa nova e já entra nela. O redirecionamento fica com o cliente. */
export async function createCompanyAction(payload: {
  name: string
  document?: string
  segmento: string
}): Promise<{ error: string } | undefined> {
  try {
    const data = await apiPost<AuthTokens>('/auth/companies', payload)
    await createSession(data.accessToken, data.refreshToken)
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401) redirect(SESSION_EXPIRED_PATH)
      if (err.status === 400 || err.status === 403 || err.status === 409) return { error: err.message }
    }
    return { error: 'Erro ao criar empresa. Tente novamente.' }
  }
}

export async function logoutAction() {
  try {
    // Invalida o refresh token no banco antes de apagar os cookies
    await apiPost('/auth/logout', {})
  } catch {
    // Ignora erros — apaga os cookies de qualquer forma
  }
  await deleteSession()
  // redirect é feito no cliente após o await (redirect() não funciona em onClick handlers)
}
