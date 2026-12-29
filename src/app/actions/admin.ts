'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { ApiError } from '@/lib/api'
import {
  createAdminPlan, deleteAdminTenant, deleteAdminUser, markAdminFaturaPaid, requestAdminLogin, updateAdminPlan, updateAdminTenantBilling,
  type DeletedTenantSummary, type PlanPayload, type TenantBillingPayload,
} from '@/lib/admin-api'
import { ADMIN_COOKIE, ADMIN_LOGIN_PATH, adminCookieOptions } from '@/lib/session-cookies'

export async function adminLoginAction(email: string, password: string): Promise<{ error: string } | undefined> {
  try {
    const { token, expiresAt } = await requestAdminLogin(email, password)
    ;(await cookies()).set(ADMIN_COOKIE, token, adminCookieOptions(new Date(expiresAt)))
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401) return { error: 'E-mail ou senha inválidos.' }
      if (err.status === 429) return { error: 'Muitas tentativas. Aguarde alguns minutos.' }
      if (err.status === 503) return { error: 'Painel não configurado: defina ADMIN_EMAIL, ADMIN_PASSWORD e ADMIN_JWT_SECRET na API.' }
    }
    return { error: 'Não foi possível entrar. Tente novamente.' }
  }
}

export async function adminLogoutAction() {
  ;(await cookies()).delete(ADMIN_COOKIE)
  redirect(ADMIN_LOGIN_PATH)
}

export async function adminMarkFaturaPaidAction(id: string): Promise<{ error: string } | undefined> {
  try {
    await markAdminFaturaPaid(id)
  } catch (err) {
    // redirect() do cliente (sessão expirada) precisa continuar subindo
    if (!(err instanceof ApiError)) throw err
    return { error: err.message }
  }
  revalidatePath('/admin', 'layout')
}

async function run(fn: () => Promise<unknown>): Promise<{ error: string } | undefined> {
  try {
    await fn()
  } catch (err) {
    // redirect() (sessão expirada) precisa continuar subindo
    if (!(err instanceof ApiError)) throw err
    return { error: err.message }
  }
  revalidatePath('/admin', 'layout')
}

export async function adminSavePlanAction(code: string | null, payload: PlanPayload) {
  return run(() => (code ? updateAdminPlan(code, payload) : createAdminPlan(payload)))
}

export async function adminUpdateTenantBillingAction(id: string, payload: TenantBillingPayload) {
  return run(() => updateAdminTenantBilling(id, payload))
}

export async function adminDeleteTenantAction(
  id: string,
  confirmName: string,
): Promise<DeletedTenantSummary | { error: string }> {
  let summary: DeletedTenantSummary
  try {
    summary = await deleteAdminTenant(id, confirmName)
  } catch (err) {
    if (!(err instanceof ApiError)) throw err
    return { error: err.message }
  }
  revalidatePath('/admin', 'layout')
  return summary
}

export async function adminDeleteUserAction(id: string) {
  return run(() => deleteAdminUser(id))
}
