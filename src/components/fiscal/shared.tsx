'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { Crt, ProductValueMode } from '@/app/actions/fiscal'

export const CRT_OPTIONS: { value: Crt; label: string }[] = [
  { value: '1', label: 'Simples Nacional' },
  { value: '2', label: 'Simples Nacional — excesso de sublimite de receita bruta' },
  { value: '3', label: 'Regime Normal (Lucro Presumido ou Real)' },
  { value: '4', label: 'MEI — Microempreendedor Individual' },
]

export const crtLabel = (c: Crt) => CRT_OPTIONS.find((o) => o.value === c)?.label ?? c

export const PRODUCT_VALUE_OPTIONS: { value: ProductValueMode; label: string; hint: string }[] = [
  { value: 'nfe_total', label: 'Valor Total da NF-e', hint: 'O que o comprador pagou, com descontos (igual ao pedido)' },
  { value: 'listing', label: 'Preço do anúncio', hint: 'Preço do anúncio, sem descontos' },
  { value: 'product', label: 'Preço do cadastro', hint: 'Preço do produto no Synk' },
]

export const productValueLabel = (v?: ProductValueMode) =>
  PRODUCT_VALUE_OPTIONS.find((o) => o.value === v)?.label ?? 'Valor Total da NF-e'

export function formatCnpj(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 14)
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

/** Tempo até o certificado vencer, como no UpSeller ("277d 19h 17m") */
export function certRemaining(validTo: string): { text: string; expired: boolean; soon: boolean } {
  const ms = new Date(validTo).getTime() - Date.now()
  if (ms <= 0) return { text: 'Vencido', expired: true, soon: true }
  const m = Math.floor(ms / 60000)
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  return { text: `${d}d ${h}h ${m % 60}m`, expired: false, soon: d < 30 }
}

export function Field({ label, required, hint, error, children, className }: {
  label: string
  required?: boolean
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className="text-[13px] font-medium text-synk-navy">
        {label}{required && <span className="ml-0.5 text-synk-danger">*</span>}
      </span>
      {children}
      {error ? <span className="text-[12px] text-synk-danger">{error}</span>
        : hint ? <span className="text-[12px] text-[#94A3B8]">{hint}</span> : null}
    </label>
  )
}

export const selectClass =
  'h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-[13px] text-synk-navy outline-none focus:border-synk-indigo focus:ring-2 focus:ring-synk-indigo/15 disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]'

export function Toggle({ label, description, checked, onChange, disabled }: {
  label: string
  description?: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className={cn('flex cursor-pointer items-start justify-between gap-4 rounded-md border border-[#E2E8F0] px-4 py-3', disabled && 'cursor-not-allowed opacity-60')}>
      <span>
        <span className="block text-[13px] font-medium text-synk-navy">{label}</span>
        {description && <span className="block text-[12px] leading-relaxed text-[#64748B]">{description}</span>}
      </span>
      <input
        type="checkbox" role="switch" checked={checked} disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-4 shrink-0 accent-synk-indigo"
      />
    </label>
  )
}
