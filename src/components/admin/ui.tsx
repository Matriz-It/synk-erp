import Link from 'next/link'
import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FaturaStatus, TenantBillingState } from '@/lib/admin-api'

// ── Formatação ─────────────────────────────────────────────────────────────

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatBRL = (value: number) => brl.format(value)

/** 'YYYY-MM-DD' → 'dd/mm/aaaa' sem passar por fuso horário. */
export function formatDay(day: string | null | undefined) {
  if (!day) return '—'
  const [y, m, d] = day.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('pt-BR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
  })
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** 'YYYY-MM' → 'dez/26' */
export function formatMonth(month: string) {
  const [y, m] = month.split('-')
  return `${MONTHS[Number(m) - 1]}/${y.slice(2)}`
}

export const ROLE_LABEL: Record<string, string> = {
  proprietario: 'Proprietário',
  admin: 'Administrador',
  financeiro: 'Financeiro',
  vendedor: 'Vendedor',
  user: 'Usuário',
}

// ── Situação (texto + cor, nunca só cor) ───────────────────────────────────

const STATE_STYLE: Record<TenantBillingState, { label: string; className: string; dot: string }> = {
  trial:     { label: 'Em teste',  className: 'bg-synk-info-bg text-synk-indigo',   dot: 'bg-synk-indigo' },
  em_dia:    { label: 'Em dia',    className: 'bg-synk-success-bg text-[#047857]',  dot: 'bg-synk-success' },
  vencida:   { label: 'Vencida',   className: 'bg-synk-warning-bg text-[#B45309]',  dot: 'bg-synk-warning' },
  bloqueada: { label: 'Bloqueada', className: 'bg-synk-danger-bg text-[#B91C1C]',   dot: 'bg-synk-danger' },
  gratuito:  { label: 'Gratuito',  className: 'bg-[#F1F5F9] text-[#334155]',        dot: 'bg-[#64748B]' },
  isenta:    { label: 'Isenta',    className: 'bg-[#F5F3FF] text-[#6D28D9]',        dot: 'bg-[#8B5CF6]' },
  inativa:   { label: 'Inativa',   className: 'bg-[#F1F5F9] text-[#475569]',        dot: 'bg-[#94A3B8]' },
}
export const STATE_LABEL = Object.fromEntries(
  Object.entries(STATE_STYLE).map(([k, v]) => [k, v.label]),
) as Record<TenantBillingState, string>

export function StatePill({ state }: { state: TenantBillingState }) {
  const s = STATE_STYLE[state]
  return <Pill className={s.className} dot={s.dot}>{s.label}</Pill>
}

export function FaturaPill({ status, overdueDays }: { status: FaturaStatus; overdueDays: number }) {
  if (status === 'pago') return <Pill className={STATE_STYLE.em_dia.className} dot={STATE_STYLE.em_dia.dot}>Paga</Pill>
  if (status === 'cancelado') return <Pill className={STATE_STYLE.inativa.className} dot={STATE_STYLE.inativa.dot}>Cancelada</Pill>
  if (overdueDays > 0) {
    return (
      <Pill className={STATE_STYLE.vencida.className} dot={STATE_STYLE.vencida.dot}>
        Vencida há {overdueDays} {overdueDays === 1 ? 'dia' : 'dias'}
      </Pill>
    )
  }
  return <Pill className={STATE_STYLE.trial.className} dot={STATE_STYLE.trial.dot}>Pendente</Pill>
}

function Pill({ children, className, dot }: { children: ReactNode; className: string; dot: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm px-2 py-0.5 text-[11px] font-semibold', className)}>
      <span className={cn('size-1.5 rounded-full', dot)} aria-hidden />
      {children}
    </span>
  )
}

// ── Estrutura ──────────────────────────────────────────────────────────────

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold text-synk-navy">{title}</h1>
        {description && <p className="mt-1 text-sm text-[#64748B]">{description}</p>}
      </div>
      {children}
    </div>
  )
}

export function Card({ title, action, children, className, id }: {
  title?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={cn('rounded-lg border border-[#E2E8F0] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]', className)}>
      {title && (
        <header className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-3.5">
          <h2 className="font-display text-[15px] font-bold text-synk-navy">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function StatTile({ label, value, hint, tone = 'default' }: {
  label: string
  value: string
  hint?: ReactNode
  tone?: 'default' | 'danger'
}) {
  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <p className="text-[12px] font-medium uppercase tracking-wide text-[#64748B]">{label}</p>
      <p className={cn('mt-2 font-display text-[26px] font-bold leading-none', tone === 'danger' ? 'text-[#B91C1C]' : 'text-synk-navy')}>
        {value}
      </p>
      {hint && <p className="mt-2 text-[12px] text-[#64748B]">{hint}</p>}
    </div>
  )
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-[13px] text-[#94A3B8]">{children}</td>
    </tr>
  )
}

export function Table({ head, children, minWidth = 900 }: { head: string[]; children: ReactNode; minWidth?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[13px]" style={{ minWidth }}>
        <thead className="bg-[#F8FAFC] text-[#475569]">
          <tr>{head.map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-[#E2E8F0]">{children}</tbody>
      </table>
    </div>
  )
}

export const Td = ({ children, className }: { children: ReactNode; className?: string }) => (
  <td className={cn('px-4 py-3 align-top', className)}>{children}</td>
)

// ── Filtros por URL (funcionam sem JavaScript) ─────────────────────────────

type Params = Record<string, string | number | undefined>

function href(path: string, params: Params) {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') search.set(k, String(v))
  const s = search.toString()
  return s ? `${path}?${s}` : path
}

export function SearchForm({ path, q, placeholder, hidden }: { path: string; q?: string; placeholder: string; hidden?: Params }) {
  return (
    <form action={path} method="get" className="relative w-full sm:w-80" role="search">
      {Object.entries(hidden ?? {}).map(([k, v]) => v !== undefined && v !== '' && (
        <input key={k} type="hidden" name={k} value={String(v)} />
      ))}
      <input
        name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder}
        className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white pl-3 pr-9 text-[13px] text-synk-navy outline-none placeholder:text-[#94A3B8] focus:border-synk-indigo focus:ring-2 focus:ring-synk-indigo/15"
      />
      <button type="submit" aria-label="Buscar" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-synk-indigo">
        <Search className="size-4" strokeWidth={1.75} />
      </button>
    </form>
  )
}

export function FilterTabs({ path, param, value, options, keep }: {
  path: string
  param: string
  value?: string
  options: { value?: string; label: string; count: number }[]
  keep?: Params
}) {
  return (
    <div className="inline-flex flex-wrap" role="tablist">
      {options.map((o, i) => {
        const active = (o.value ?? '') === (value ?? '')
        return (
          <Link
            key={o.label}
            href={href(path, { ...keep, [param]: o.value })}
            role="tab" aria-selected={active}
            className={cn(
              'relative flex h-9 items-center border px-3.5 text-[13px] transition-colors',
              i === 0 ? 'rounded-l-md' : '-ml-px',
              i === options.length - 1 && 'rounded-r-md',
              active ? 'z-10 border-synk-indigo bg-synk-indigo-light text-synk-indigo' : 'border-[#E2E8F0] bg-white text-synk-navy hover:bg-[#F8FAFC]',
            )}
          >
            {o.label}&nbsp;<span className={active ? 'text-synk-indigo' : 'text-[#94A3B8]'}>{o.count}</span>
          </Link>
        )
      })}
    </div>
  )
}

export function Pagination({ path, page, pageSize, total, keep }: {
  path: string; page: number; pageSize: number; total: number; keep?: Params
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  const link = (p: number, label: ReactNode, disabled: boolean, aria: string) => disabled
    ? <span className="flex size-8 items-center justify-center rounded-md text-[#CBD5E1]" aria-hidden>{label}</span>
    : <Link href={href(path, { ...keep, page: p })} aria-label={aria} className="flex size-8 items-center justify-center rounded-md text-[#475569] hover:bg-[#F1F5F9]">{label}</Link>

  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] px-5 py-3 text-[12px] text-[#64748B]">
      <span>{from}–{to} de {total}</span>
      <div className="flex items-center gap-1">
        {link(page - 1, <ChevronLeft className="size-4" />, page <= 1, 'Página anterior')}
        <span className="px-2">Página {page} de {pages}</span>
        {link(page + 1, <ChevronRight className="size-4" />, page >= pages, 'Próxima página')}
      </div>
    </div>
  )
}

/** Lê ?page= com segurança. */
export function pageParam(value: string | undefined) {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : 1
}
