'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Info, Loader2, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { updatePlanoAction, type CurrentPlan } from '@/app/actions/plano'
import {
  CYCLE_LABEL, CYCLE_MONTHS, LIMIT_ROWS, cycleSavings, defaultCycle, formatLimit, formatPrice,
  isFree, listPrice, offeredCycles, type BillingCycle, type PlanView, type Usage,
} from '@/lib/plans'

const SALES_MAIL = 'mailto:vendas@synkerp.com?subject=Plano%20personalizado%20Synk%20ERP'

export function PlanoView({ current }: { current: CurrentPlan }) {
  const router = useRouter()
  const [saving, setSaving] = useState<string | null>(null)
  const readOnly = !!current.managedBy

  async function choose(plan: PlanView, cycle: BillingCycle) {
    const price = plan.prices[cycle] ?? 0
    const months = CYCLE_MONTHS[cycle]
    const total = price * months
    const detail = months === 1
      ? `${formatPrice(price)} por mês`
      : `${months} × ${formatPrice(price)} = ${formatPrice(total)}, cobrados por ${CYCLE_LABEL[cycle].toLowerCase()}`
    if (!window.confirm(`Assinar o plano ${plan.name} (${CYCLE_LABEL[cycle].toLowerCase()})?\n\n${detail}.\nA fatura aparece em Faturas para pagamento.`)) return

    setSaving(plan.code)
    const result = await updatePlanoAction(plan.code, cycle)
    setSaving(null)
    if ('error' in result) { toast.error(result.error); return }
    toast.success(`Plano ${plan.name} ativado! Acesse Faturas para pagar.`)
    router.refresh()
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-synk-navy">Plano</h1>
          <p className="text-sm text-[#64748B]">Escolha o plano ideal para o tamanho da sua operação</p>
        </div>
        <Link href="/dashboard/faturas" className="text-[13px] font-medium text-synk-indigo hover:underline">Ver faturas →</Link>
      </div>

      <CurrentPlanCard current={current} />

      {readOnly ? (
        <Notice>
          O plano desta empresa é o da empresa principal <strong>{current.managedBy!.name}</strong>. Para trocar de plano, entre nela pelo seletor de empresa.
        </Notice>
      ) : current.negotiatedPrice || current.plan.isCustom ? (
        <Notice>Sua empresa tem condições negociadas. Para mudar de plano, fale com o nosso time comercial.</Notice>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {current.offering.map((p) => (
          <PlanCard
            key={p.code}
            plan={p}
            current={current}
            disabled={readOnly || current.negotiatedPrice || current.plan.isCustom || saving !== null}
            saving={saving === p.code}
            onChoose={(cycle) => choose(p, cycle)}
          />
        ))}
      </div>

      <p className="text-[12px] text-[#94A3B8]">
        Banco de mídias e espaço de NF-e são reservados para as próximas funções do Synk e ainda não são cobrados por uso.
      </p>
    </div>
  )
}

function CurrentPlanCard({ current }: { current: CurrentPlan }) {
  const { plan, usage, limits } = current
  return (
    <section className="grid gap-6 rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)] lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div>
        <p className="text-[12px] font-medium uppercase tracking-wide text-[#64748B]">Seu plano</p>
        <p className="mt-1 font-display text-2xl font-bold text-synk-navy">{plan.name}</p>
        <p className="mt-1 text-[13px] text-[#64748B]">
          {current.billingExempt
            ? 'Cortesia — sem cobrança'
            : current.monthlyPrice === 0
              ? 'Gratuito para sempre'
              : <>{formatPrice(current.monthlyPrice)}/mês · {CYCLE_LABEL[current.cycle]}{current.negotiatedPrice && ' · condição negociada'}</>}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <UsageMeter label="Pedidos este mês" used={usage.ordersPerMonth} limit={limits.ordersPerMonth} />
        <UsageMeter label="Lojas de marketplace" used={usage.marketplaceStores} limit={limits.marketplaceStores} />
        <UsageMeter label="Empresas (CNPJ)" used={usage.companies} limit={limits.companies} />
        <UsageMeter label="Subcontas" used={usage.subaccounts} limit={limits.subaccounts} />
      </div>
    </section>
  )
}

/** Medidor de uso: valor em texto + barra (cor de alerta só perto do limite, sempre com texto). */
function UsageMeter({ label, used, limit }: { label: string; used: Usage[keyof Usage]; limit: number | null }) {
  const pct = limit === null ? 0 : limit === 0 ? 100 : Math.min(100, (used / limit) * 100)
  const full = limit !== null && used >= limit
  const near = !full && limit !== null && pct >= 80
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        <span className="text-[#475569]">{label}</span>
        <span className="font-semibold text-synk-navy">
          {used.toLocaleString('pt-BR')}{' '}
          <span className="font-normal text-[#94A3B8]">/ {limit === null ? 'ilimitado' : limit.toLocaleString('pt-BR')}</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F1F5F9]" aria-hidden>
        {limit !== null && (
          <div className={cn('h-full rounded-full', full ? 'bg-synk-danger' : near ? 'bg-synk-warning' : 'bg-synk-indigo')} style={{ width: `${pct}%` }} />
        )}
      </div>
      {(full || near) && (
        <p className={cn('mt-1 text-[11px]', full ? 'text-[#B91C1C]' : 'text-[#B45309]')}>
          {full ? 'Limite atingido — faça upgrade para continuar.' : 'Perto do limite do plano.'}
        </p>
      )}
    </div>
  )
}

function PlanCard({ plan, current, disabled, saving, onChoose }: {
  plan: PlanView
  current: CurrentPlan
  disabled: boolean
  saving: boolean
  onChoose: (cycle: BillingCycle) => void
}) {
  const cycles = offeredCycles(plan)
  const isCurrentPlan = plan.code === current.plan.code
  const [cycle, setCycle] = useState<BillingCycle | null>(
    isCurrentPlan && plan.prices[current.cycle] !== null ? current.cycle : defaultCycle(plan),
  )
  const free = isFree(plan)
  const price = cycle ? plan.prices[cycle] : null
  const was = cycle ? listPrice(plan, cycle) : null
  const savings = cycle ? cycleSavings(plan, cycle) : 0
  const isCurrent = isCurrentPlan && (free || cycle === current.cycle)
  const lower = plan.sortOrder < current.plan.sortOrder

  return (
    <div className={cn(
      'relative flex flex-col rounded-lg border bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]',
      isCurrentPlan ? 'border-synk-indigo ring-1 ring-synk-indigo' : 'border-[#E2E8F0]',
    )}>
      {plan.highlight && (
        <span className="absolute right-3 top-3 rounded-sm bg-synk-success-bg px-2 py-0.5 text-[11px] font-semibold text-[#047857]">Mais popular</span>
      )}
      <div className="flex items-center gap-2">
        <h3 className="font-display text-[17px] font-bold text-synk-navy">{plan.name}</h3>
        {isCurrentPlan && <span className="rounded-sm bg-synk-indigo-light px-1.5 py-0.5 text-[10px] font-semibold text-synk-indigo">Plano atual</span>}
      </div>
      <p className="mt-1 min-h-[36px] text-[12px] text-[#64748B]">{plan.description}</p>

      <div className="mt-3 min-h-[60px]">
        {plan.isCustom ? (
          <p className="font-display text-[20px] font-bold text-synk-navy">Sob orçamento</p>
        ) : (
          <>
            <p className="flex items-baseline gap-1">
              <span className="font-display text-[28px] font-bold text-synk-navy">{formatPrice(price ?? 0)}</span>
              <span className="text-[12px] text-[#94A3B8]">/mês</span>
            </p>
            {was !== null && <p className="text-[12px] text-[#94A3B8] line-through">{formatPrice(was)}/mês</p>}
          </>
        )}
      </div>

      {!plan.isCustom && !free && (
        <div className="mt-2">
          {cycles.length > 1 ? (
            <div className="grid grid-flow-col auto-cols-fr rounded-md bg-[#F1F5F9] p-0.5" role="radiogroup" aria-label={`Ciclo do plano ${plan.name}`}>
              {cycles.map((c) => (
                <button
                  key={c} type="button" role="radio" aria-checked={cycle === c}
                  onClick={() => setCycle(c)}
                  className={cn('rounded px-2 py-1.5 text-[12px] font-medium transition-colors', cycle === c ? 'bg-white text-synk-indigo shadow-sm' : 'text-[#475569] hover:text-synk-navy')}
                >
                  {CYCLE_LABEL[c]}
                </button>
              ))}
            </div>
          ) : (
            <p className="rounded-md bg-[#F1F5F9] py-1.5 text-center text-[12px] text-[#475569]">
              Apenas pagamento {cycle ? CYCLE_LABEL[cycle].toLowerCase() : ''}
            </p>
          )}
          <p className="mt-1 h-4 text-[11px] font-medium text-[#047857]">{savings > 0 ? `Economize ${formatPrice(savings)}` : ''}</p>
        </div>
      )}

      <div className="mt-3">
        {plan.isCustom ? (
          <a href={SALES_MAIL} className="flex h-9 items-center justify-center gap-2 rounded-md border border-synk-indigo text-[13px] font-semibold text-synk-indigo hover:bg-synk-indigo-light">
            <Mail className="size-3.5" strokeWidth={1.75} />Falar com vendas
          </a>
        ) : isCurrent ? (
          <div className="flex h-9 items-center justify-center gap-1.5 rounded-md bg-[#F1F5F9] text-[13px] font-semibold text-[#64748B]">
            <Check className="size-3.5" strokeWidth={2} />Plano atual
          </div>
        ) : lower ? (
          <div className="flex h-9 items-center justify-center rounded-md border border-dashed border-[#E2E8F0] text-[12px] text-[#94A3B8]">
            Para reduzir, fale com o suporte
          </div>
        ) : (
          <button
            type="button" disabled={disabled || !cycle} onClick={() => cycle && onChoose(cycle)}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-synk-indigo text-[13px] font-semibold text-white transition-colors hover:bg-synk-indigo-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            {isCurrentPlan ? `Mudar para ${CYCLE_LABEL[cycle!].toLowerCase()}` : 'Fazer upgrade'}
          </button>
        )}
      </div>

      <ul className="mt-5 flex flex-col gap-2 border-t border-[#F1F5F9] pt-4">
        {LIMIT_ROWS.map((row) => (
          <li key={row.key} className="flex items-start gap-2 text-[13px] text-[#334155]">
            <Check className="mt-0.5 size-3.5 shrink-0 text-[#14b87e]" strokeWidth={2} />
            {formatLimit(row, plan.limits[row.key])}
          </li>
        ))}
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-[13px] text-[#334155]">
            <Check className="mt-0.5 size-3.5 shrink-0 text-[#14b87e]" strokeWidth={2} />{f}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-synk-indigo/20 bg-synk-indigo-light px-4 py-3 text-[13px] text-synk-navy">
      <Info className="mt-0.5 size-4 shrink-0 text-synk-indigo" strokeWidth={1.75} />
      <p>{children}</p>
    </div>
  )
}
