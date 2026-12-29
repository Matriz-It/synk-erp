'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { adminUpdateTenantBillingAction } from '@/app/actions/admin'
import type { AdminTenantDetail, TenantBillingPayload } from '@/lib/admin-api'
import {
  CYCLES, CYCLE_LABEL, CYCLE_MONTHS, LIMIT_ROWS, LIMIT_TITLE, formatPrice, offeredCycles,
  type BillingCycle, type PlanLimits,
} from '@/lib/plans'

type LimitMode = 'plano' | 'ilimitado' | 'valor'
type LimitState = { mode: LimitMode; value: string }

const selectCls = 'h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-[13px] text-synk-navy outline-none focus:border-synk-indigo focus:ring-2 focus:ring-synk-indigo/15'

export function TenantBillingForm({ tenantId, detail }: { tenantId: string; detail: AdminTenantDetail }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const sub = detail.subscription

  const [planCode, setPlanCode] = useState(sub.planCode)
  const [cycle, setCycle] = useState<BillingCycle>(sub.billingCycle)
  const [negotiated, setNegotiated] = useState(sub.customMonthlyPrice !== null)
  const [price, setPrice] = useState(sub.customMonthlyPrice !== null ? String(sub.customMonthlyPrice).replace('.', ',') : '')
  const [exempt, setExempt] = useState(sub.billingExempt)
  const [trialEnd, setTrialEnd] = useState(sub.trialEndsAt ? sub.trialEndsAt.slice(0, 10) : '')
  const [limits, setLimits] = useState<Record<keyof PlanLimits, LimitState>>(() =>
    Object.fromEntries(LIMIT_ROWS.map((r) => {
      const v = sub.customLimits?.[r.key]
      const state: LimitState = v === undefined ? { mode: 'plano', value: '' } : v === null ? { mode: 'ilimitado', value: '' } : { mode: 'valor', value: String(v) }
      return [r.key, state]
    })) as Record<keyof PlanLimits, LimitState>,
  )
  const [error, setError] = useState<string | null>(null)

  const plan = detail.plans.find((p) => p.code === planCode) ?? detail.plan
  const cycles = plan.isCustom ? CYCLES : offeredCycles(plan)
  const listMonthly = plan.prices[cycle]
  const customValue = negotiated ? parseMoney(price) : null
  const monthly = customValue ?? listMonthly ?? 0
  const billable = !exempt && monthly > 0

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (negotiated && (customValue === null || customValue < 0)) return setError('Informe o preço negociado por mês.')
    if (!negotiated && !exempt && plan.isCustom) return setError('Plano sob orçamento precisa de preço negociado (ou marque como isenta com preço 0).')
    if (!negotiated && listMonthly === null) return setError(`${plan.name} não é vendido no ciclo ${CYCLE_LABEL[cycle].toLowerCase()}. Escolha outro ciclo ou negocie o preço.`)

    const customLimits: Partial<PlanLimits> = {}
    for (const row of LIMIT_ROWS) {
      const l = limits[row.key]
      if (l.mode === 'plano') continue
      if (l.mode === 'ilimitado') { customLimits[row.key] = null; continue }
      const n = Number(l.value)
      if (l.value.trim() === '' || !Number.isInteger(n) || n < 0) return setError(`${LIMIT_TITLE[row.key]}: use um número inteiro.`)
      customLimits[row.key] = n
    }

    const payload: TenantBillingPayload = {
      planCode,
      billingCycle: cycle,
      customMonthlyPrice: negotiated ? customValue : null,
      customLimits: Object.keys(customLimits).length ? customLimits : null,
      billingExempt: exempt,
      trialEndsAt: trialEnd ? new Date(`${trialEnd}T23:59:59-03:00`).toISOString() : null,
    }

    const hadPending = detail.faturas.some((f) => f.status === 'pendente')
    if (hadPending && !billable && !confirm('Sem cobrança, as faturas pendentes desta empresa serão canceladas. Continuar?')) return

    start(async () => {
      const result = await adminUpdateTenantBillingAction(tenantId, payload)
      if (result?.error) { setError(result.error); return }
      toast.success('Assinatura atualizada')
      router.refresh()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Plano">
          <select value={planCode} onChange={(e) => setPlanCode(e.target.value)} className={selectCls}>
            {detail.plans.map((p) => (
              <option key={p.code} value={p.code}>{p.name}{p.active ? '' : ' (fora de venda)'}</option>
            ))}
          </select>
        </Field>
        <Field label="Ciclo de cobrança">
          <select value={cycle} onChange={(e) => setCycle(e.target.value as BillingCycle)} className={selectCls}>
            {CYCLES.map((c) => (
              <option key={c} value={c} disabled={!negotiated && !cycles.includes(c)}>
                {CYCLE_LABEL[c]}{plan.prices[c] !== null && !plan.isCustom ? ` · ${formatPrice(plan.prices[c]!)}/mês` : ''}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="flex flex-col gap-2">
        <Check label="Preço negociado (substitui o preço de tabela)" checked={negotiated} onChange={setNegotiated} />
        {negotiated && (
          <div className="relative max-w-[220px]">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-[#94A3B8]">R$</span>
            <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="pl-9" placeholder="0,00 por mês" />
          </div>
        )}
        <Check label="Isenta de cobrança (parceiro, cortesia, conta interna)" checked={exempt} onChange={setExempt} />
      </div>

      <Field label="Fim do período de teste (opcional — a 1ª fatura começa depois dele)" className="max-w-[320px]">
        <Input type="date" value={trialEnd} onChange={(e) => setTrialEnd(e.target.value)} />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-semibold text-synk-navy">Limites desta empresa</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {LIMIT_ROWS.map((row) => {
            const l = limits[row.key]
            const planValue = plan.limits[row.key]
            return (
              <div key={row.key} className="flex flex-col gap-1.5">
                <Label className="text-[12px] text-[#475569]">{LIMIT_TITLE[row.key]}</Label>
                <div className="flex gap-2">
                  <select value={l.mode} className={`${selectCls} w-[150px] shrink-0`}
                    onChange={(e) => setLimits((s) => ({ ...s, [row.key]: { mode: e.target.value as LimitMode, value: l.value || String(planValue ?? 0) } }))}>
                    <option value="plano">Do plano ({planValue === null ? 'ilimitado' : planValue})</option>
                    <option value="valor">Personalizado</option>
                    <option value="ilimitado">Ilimitado</option>
                  </select>
                  {l.mode === 'valor' && (
                    <Input type="number" min={0} value={l.value}
                      onChange={(e) => setLimits((s) => ({ ...s, [row.key]: { mode: 'valor', value: e.target.value } }))} />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </fieldset>

      <div className="rounded-md bg-[#F8FAFC] px-4 py-3 text-[13px] text-[#475569]">
        {billable
          ? <>Cobrança: <b className="text-synk-navy">{formatPrice(monthly)}/mês</b> · fatura de <b className="text-synk-navy">{formatPrice(monthly * CYCLE_MONTHS[cycle])}</b> a cada {CYCLE_MONTHS[cycle] === 1 ? 'mês' : `${CYCLE_MONTHS[cycle]} meses`}. Faturas pendentes são atualizadas ao salvar.</>
          : <>Sem cobrança: faturas pendentes serão canceladas ao salvar.</>}
      </div>

      {error && <p role="alert" className="rounded-md bg-synk-danger-bg px-3 py-2 text-[13px] text-[#B91C1C]">{error}</p>}

      <div className="flex justify-end">
        <Button type="submit" disabled={pending} className="bg-synk-indigo hover:bg-synk-indigo-hover">
          {pending && <Loader2 className="size-4 animate-spin" />}Salvar assinatura
        </Button>
      </div>
    </form>
  )
}

function parseMoney(v: string): number | null {
  const n = Number(v.trim().replace(/\./g, '').replace(',', '.'))
  return v.trim() === '' || Number.isNaN(n) ? null : Math.round(n * 100) / 100
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ''}`}>
      <Label className="text-[12px] text-[#475569]">{label}</Label>
      {children}
    </div>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[13px] text-synk-navy">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[#3D3EBF]" />
      {label}
    </label>
  )
}
