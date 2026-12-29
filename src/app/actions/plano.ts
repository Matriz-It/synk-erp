'use server'

import { redirect } from 'next/navigation'
import { SESSION_EXPIRED_PATH } from '@/lib/session-cookies'
import { apiGet, apiPatch, ApiError } from '@/lib/api'
import type { Fatura } from '@/components/faturas/types'
import type { BillingCycle, PlanLimits, PlanView, Usage } from '@/lib/plans'

export interface CurrentPlan {
  plan: PlanView
  cycle: BillingCycle
  monthlyPrice: number
  negotiatedPrice: boolean
  billingExempt: boolean
  /** Preenchido quando a empresa é filha: o plano é da empresa principal. */
  managedBy: { id: string; name: string } | null
  limits: PlanLimits
  usage: Usage
  offering: PlanView[]
}

export interface UpdatePlanoResult {
  plan: string
  cycle: BillingCycle
  fatura: Fatura | null
}

export async function getCurrentPlanAction(): Promise<CurrentPlan | null> {
  try {
    return await apiGet<CurrentPlan>('/plans/current')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return null
  }
}

export async function updatePlanoAction(
  plan: string,
  cycle: BillingCycle,
): Promise<UpdatePlanoResult | { error: string }> {
  try {
    return await apiPatch<UpdatePlanoResult>('/faturas/plano', { plan, cycle })
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401) redirect(SESSION_EXPIRED_PATH)
      if (err.status < 500) return { error: err.message }
    }
    return { error: 'Não foi possível trocar o plano. Tente novamente.' }
  }
}
