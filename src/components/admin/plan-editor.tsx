'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Pencil, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { adminSavePlanAction } from '@/app/actions/admin'
import type { AdminPlan, PlanPayload } from '@/lib/admin-api'
import {
  CYCLES, CYCLE_LABEL, LIMIT_ROWS, LIMIT_TITLE, formatLimit, formatPrice,
  type BillingCycle, type PlanLimits,
} from '@/lib/plans'

const PRICE_FIELD: Record<BillingCycle, 'priceMonthly' | 'priceSemiannual' | 'priceAnnual'> = {
  mensal: 'priceMonthly',
  semestral: 'priceSemiannual',
  anual: 'priceAnnual',
}

type Editing = { mode: 'create' } | { mode: 'edit'; plan: AdminPlan }

export function PlanEditor({ plans }: { plans: AdminPlan[] }) {
  const [editing, setEditing] = useState<Editing | null>(null)

  return (
    <>
      <div className="flex justify-end">
        <Button onClick={() => setEditing({ mode: 'create' })} className="h-9 bg-synk-indigo text-[13px] font-semibold hover:bg-synk-indigo-hover">
          <Plus className="size-4" />Novo plano
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => (
          <div key={p.code} className={cn('flex flex-col rounded-lg border bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]', p.active ? 'border-[#E2E8F0]' : 'border-dashed border-[#CBD5E1] opacity-80')}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="flex flex-wrap items-center gap-1.5 font-display text-[17px] font-bold text-synk-navy">
                  {p.name}
                  {p.highlight && <Badge tone="success">Mais popular</Badge>}
                  {!p.active && <Badge tone="muted">Fora de venda</Badge>}
                  {p.isCustom && <Badge tone="info">Sob orçamento</Badge>}
                </p>
                <p className="font-mono text-[11px] text-[#94A3B8]">{p.code} · ordem {p.sortOrder}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setEditing({ mode: 'edit', plan: p })} className="h-8 text-[12px]">
                <Pencil className="size-3.5" />Editar
              </Button>
            </div>
            <p className="mt-2 text-[13px] text-[#64748B]">{p.description || '—'}</p>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {CYCLES.map((c) => (
                <div key={c} className="rounded-md bg-[#F8FAFC] px-2 py-2">
                  <p className="text-[11px] text-[#64748B]">{CYCLE_LABEL[c]}</p>
                  <p className="text-[13px] font-semibold text-synk-navy">
                    {p.isCustom ? '—' : p.prices[c] === null ? <span className="font-normal text-[#94A3B8]">não oferece</span> : `${formatPrice(p.prices[c]!)}/mês`}
                  </p>
                </div>
              ))}
            </div>

            <ul className="mt-4 flex flex-col gap-1 text-[12px] text-[#475569]">
              {LIMIT_ROWS.map((row) => <li key={row.key}>• {formatLimit(row, p.limits[row.key])}</li>)}
              {p.features.map((f) => <li key={f}>• {f}</li>)}
            </ul>
            <p className="mt-auto pt-4 text-[12px] text-[#94A3B8]">{p.tenants} {p.tenants === 1 ? 'empresa neste plano' : 'empresas neste plano'}</p>
          </div>
        ))}
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {editing && <PlanForm key={editing.mode === 'edit' ? editing.plan.code : 'new'} editing={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </>
  )
}

function PlanForm({ editing, onDone }: { editing: Editing; onDone: () => void }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const plan = editing.mode === 'edit' ? editing.plan : null

  const [code, setCode] = useState('')
  const [name, setName] = useState(plan?.name ?? '')
  const [description, setDescription] = useState(plan?.description ?? '')
  const [sortOrder, setSortOrder] = useState(String(plan?.sortOrder ?? 50))
  const [active, setActive] = useState(plan?.active ?? false)
  const [highlight, setHighlight] = useState(plan?.highlight ?? false)
  const [isCustom, setIsCustom] = useState(plan?.isCustom ?? false)
  const [prices, setPrices] = useState<Record<BillingCycle, string | null>>(() => ({
    mensal: plan ? toText(plan.prices.mensal) : '',
    semestral: plan ? toText(plan.prices.semestral) : null,
    anual: plan ? toText(plan.prices.anual) : null,
  }))
  const [limits, setLimits] = useState<Record<keyof PlanLimits, string | null>>(() =>
    Object.fromEntries(LIMIT_ROWS.map((r) => [r.key, plan ? toText(plan.limits[r.key]) : '0'])) as Record<keyof PlanLimits, string | null>,
  )
  const [features, setFeatures] = useState((plan?.features ?? []).join('\n'))
  const [error, setError] = useState<string | null>(null)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const payload: PlanPayload = {
      name: name.trim(),
      description: description.trim(),
      sortOrder: Number(sortOrder) || 0,
      active, highlight, isCustom,
      features: features.split('\n').map((f) => f.trim()).filter(Boolean),
      limits: {} as PlanLimits,
    }
    for (const c of CYCLES) {
      const v = prices[c]
      const n = v === null ? null : parseMoney(v)
      if (!isCustom && v !== null && (n === null || n < 0)) return setError(`Preço ${CYCLE_LABEL[c].toLowerCase()} inválido.`)
      payload[PRICE_FIELD[c]] = isCustom ? null : n
    }
    if (!isCustom && CYCLES.every((c) => payload[PRICE_FIELD[c]] === null)) {
      return setError('Ofereça pelo menos um ciclo de pagamento, ou marque o plano como sob orçamento.')
    }
    for (const row of LIMIT_ROWS) {
      const v = limits[row.key]
      if (v === null) { payload.limits![row.key] = null; continue }
      const n = Number(v)
      if (!Number.isInteger(n) || n < 0) return setError(`${LIMIT_TITLE[row.key]}: use um número inteiro ou marque ilimitado.`)
      payload.limits![row.key] = n
    }
    if (!plan) {
      if (!/^[a-z0-9_]{2,40}$/.test(code)) return setError('Código: só letras minúsculas, números e _ (ex.: inicial).')
      payload.code = code
    }
    if (payload.name!.length < 2) return setError('Informe o nome do plano.')

    start(async () => {
      const result = await adminSavePlanAction(plan?.code ?? null, payload)
      if (result?.error) { setError(result.error); return }
      toast.success(plan ? 'Plano atualizado' : 'Plano criado')
      router.refresh()
      onDone()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{plan ? `Editar ${plan.name}` : 'Novo plano'}</DialogTitle>
        <DialogDescription>
          {plan
            ? 'Mudar o preço atualiza as faturas pendentes de quem paga o preço de tabela. Empresas com preço negociado não mudam.'
            : 'Crie o plano fora de venda e ative quando estiver pronto.'}
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {!plan && (
          <Field label="Código (fixo, sem espaços)">
            <Input value={code} onChange={(e) => setCode(e.target.value.toLowerCase())} placeholder="inicial" />
          </Field>
        )}
        <Field label="Nome"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
        <Field label="Ordem de exibição"><Input type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} /></Field>
        <Field label="Descrição" className="sm:col-span-2"><Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={160} /></Field>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Check label="À venda (aparece na landing e na tela de plano)" checked={active} onChange={setActive} />
        <Check label="Selo “Mais popular”" checked={highlight} onChange={setHighlight} />
        <Check label="Sob orçamento (sem preço público)" checked={isCustom} onChange={setIsCustom} />
      </div>

      {!isCustom && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-[13px] font-semibold text-synk-navy">Preço por mês em cada ciclo</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {CYCLES.map((c) => (
              <div key={c} className="rounded-md border border-[#E2E8F0] p-3">
                <Check label={`Oferecer ${CYCLE_LABEL[c].toLowerCase()}`} checked={prices[c] !== null}
                  onChange={(on) => setPrices((p) => ({ ...p, [c]: on ? '' : null }))} />
                {prices[c] !== null && (
                  <div className="relative mt-2">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-[#94A3B8]">R$</span>
                    <Input inputMode="decimal" value={prices[c]!} onChange={(e) => setPrices((p) => ({ ...p, [c]: e.target.value }))} className="pl-9" placeholder="0,00" />
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="text-[12px] text-[#94A3B8]">A fatura cobra preço × meses do ciclo (6 meses = 6×, anual = 12×). Preço 0 = gratuito.</p>
        </fieldset>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-semibold text-synk-navy">Limites</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {LIMIT_ROWS.map((row) => (
            <div key={row.key} className="flex items-end gap-3">
              <Field label={LIMIT_TITLE[row.key]} className="flex-1">
                <Input type="number" min={0} disabled={limits[row.key] === null} value={limits[row.key] ?? ''}
                  onChange={(e) => setLimits((l) => ({ ...l, [row.key]: e.target.value }))} placeholder={limits[row.key] === null ? 'Ilimitado' : ''} />
              </Field>
              <div className="pb-2">
                <Check label="Ilimitado" checked={limits[row.key] === null}
                  onChange={(on) => setLimits((l) => ({ ...l, [row.key]: on ? null : '0' }))} />
              </div>
            </div>
          ))}
        </div>
        <p className="text-[12px] text-[#94A3B8]">Pedidos, lojas, empresas e subcontas são bloqueados no limite. Mídias e NF-e por enquanto só aparecem na oferta.</p>
      </fieldset>

      <Field label="Itens extras (um por linha)">
        <textarea value={features} onChange={(e) => setFeatures(e.target.value)} rows={3}
          className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-[13px] outline-none focus:border-synk-indigo focus:ring-2 focus:ring-synk-indigo/15"
          placeholder="Gerente de conta dedicado" />
      </Field>

      {error && <p role="alert" className="rounded-md bg-synk-danger-bg px-3 py-2 text-[13px] text-[#B91C1C]">{error}</p>}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>Cancelar</Button>
        <Button type="submit" disabled={pending} className="bg-synk-indigo hover:bg-synk-indigo-hover">
          {pending && <Loader2 className="size-4 animate-spin" />}{plan ? 'Salvar' : 'Criar plano'}
        </Button>
      </div>
    </form>
  )
}

function toText(v: number | null) {
  return v === null ? null : String(v).replace('.', ',')
}

function parseMoney(v: string): number | null {
  const n = Number(v.trim().replace(/\./g, '').replace(',', '.'))
  return v.trim() === '' || Number.isNaN(n) ? null : Math.round(n * 100) / 100
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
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

function Badge({ children, tone }: { children: React.ReactNode; tone: 'success' | 'muted' | 'info' }) {
  const cls = { success: 'bg-synk-success-bg text-[#047857]', muted: 'bg-[#F1F5F9] text-[#64748B]', info: 'bg-synk-info-bg text-synk-indigo' }[tone]
  return <span className={cn('rounded-sm px-1.5 py-0.5 text-[10px] font-semibold', cls)}>{children}</span>
}

