'use client'

import type { LucideIcon } from 'lucide-react'
import { Globe } from 'lucide-react'
import { cn } from '@/lib/utils'
import type {
  FreightModality, IntegrationStatus, LabelModel, MarketplaceProvider, OrderStatus,
} from '@/app/actions/integrations'

export interface StoreInfo {
  description: string
  /** Iniciais exibidas no quadrado da loja */
  mark: string
  /** Cores do quadrado da loja */
  tile: string
  /** Ícone no lugar das iniciais */
  icon?: LucideIcon
}

export const STORES: Record<MarketplaceProvider, StoreInfo> = {
  mercado_livre: {
    description: 'Pedidos, estoque e preços sincronizados com seus anúncios no Mercado Livre.',
    mark: 'ML',
    tile: 'bg-[#FFE600] text-[#2D3277]',
  },
  shopee: {
    description: 'Centralize os pedidos da Shopee e mantenha o estoque dos produtos em dia.',
    mark: 'S',
    tile: 'bg-[#EE4D2D] text-white',
  },
  tiktok_shop: {
    description: 'Receba as vendas do TikTok Shop no ERP e atualize o estoque automaticamente.',
    mark: 'TT',
    tile: 'bg-[#0F0F0F] text-white',
  },
  loja_propria: {
    description: 'Conecte o site da sua loja: produtos, estoque e pedidos controlados pelo Synk.',
    mark: 'SP',
    tile: 'bg-synk-indigo text-white',
    icon: Globe,
  },
}

export const ORDER_STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'pendente',     label: 'Pendente' },
  { value: 'em_andamento', label: 'Em andamento' },
  { value: 'entregue',     label: 'Entregue' },
  { value: 'concluido',    label: 'Concluído' },
]

export const FREIGHT_OPTIONS: { value: FreightModality; label: string }[] = [
  { value: '0', label: '0 · Por conta do remetente (CIF)' },
  { value: '1', label: '1 · Por conta do destinatário (FOB)' },
  { value: '2', label: '2 · Por conta de terceiros' },
  { value: '3', label: '3 · Transporte próprio do remetente' },
  { value: '4', label: '4 · Transporte próprio do destinatário' },
  { value: '9', label: '9 · Sem frete' },
]

export const LABEL_MODEL_OPTIONS: { value: LabelModel; label: string }[] = [
  { value: 'etiqueta',                  label: 'Etiqueta' },
  { value: 'etiqueta_declaracao',       label: 'Etiqueta + declaração de conteúdo' },
  { value: 'etiqueta_danfe',            label: 'Etiqueta + DANFE simplificada' },
  { value: 'etiqueta_danfe_declaracao', label: 'Etiqueta + DANFE simplificada + declaração de conteúdo' },
]

const STATUS_STYLE: Record<IntegrationStatus, { label: string; bg: string; text: string; dot: string }> = {
  connected:    { label: 'Conectada',    bg: 'bg-synk-success-bg', text: 'text-synk-success', dot: 'bg-synk-success' },
  disconnected: { label: 'Desconectada', bg: 'bg-[#F1F5F9]',       text: 'text-[#64748B]',    dot: 'bg-[#94A3B8]' },
  error:        { label: 'Erro',         bg: 'bg-synk-danger-bg',  text: 'text-synk-danger',  dot: 'bg-synk-danger' },
}

export function formatDateTime(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export function StoreTile({ store, size = 'md' }: { store: Pick<StoreInfo, 'mark' | 'tile' | 'icon'>; size?: 'sm' | 'md' }) {
  const Icon = store.icon
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl font-display font-extrabold',
        size === 'md' ? 'size-12 text-[15px]' : 'size-9 text-[12px]',
        store.tile,
      )}
    >
      {Icon ? <Icon className={size === 'md' ? 'size-6' : 'size-[18px]'} strokeWidth={1.75} /> : store.mark}
    </span>
  )
}

export function StatusPill({ status }: { status: IntegrationStatus }) {
  const s = STATUS_STYLE[status]
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm px-2 py-0.5 text-[11px] font-semibold', s.bg, s.text)}>
      <span className={cn('size-1.5 rounded-full', s.dot)} />
      {s.label}
    </span>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-synk-indigo/40',
        checked ? 'bg-synk-indigo' : 'bg-[#CBD5E1]',
      )}
    >
      <span className={cn('inline-block size-4 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
    </button>
  )
}
