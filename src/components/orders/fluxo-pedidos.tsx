'use client'

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle, ExternalLink, FileText, Loader2, MapPin, Package, Printer, RefreshCw, ShoppingBag, Truck, Unlock,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  orderLabelsAction, refreshChannelOrderAction, releaseStockAction,
} from '@/app/actions/orders'
import { type CanalPedido, type EtapaPedido, type Pedido, formatBRL } from './types'

export type FluxoFiltro = 'todos' | EtapaPedido

/** Etapas do fluxo, na ordem da barra lateral */
export const ETAPAS: { key: EtapaPedido; label: string; hint: string; group: 'processando' | 'outros' }[] = [
  { key: 'reservar', label: 'Para reservar', hint: 'Falta estoque no Synk para separar estes pedidos.', group: 'processando' },
  { key: 'emitir', label: 'Para emitir NF-e', hint: 'O Mercado Livre espera a nota fiscal para liberar a etiqueta.', group: 'processando' },
  { key: 'enviar', label: 'Para enviar', hint: 'Pedidos em preparação. A etiqueta ainda não foi liberada pelo canal.', group: 'processando' },
  { key: 'imprimir', label: 'Para imprimir', hint: 'Etiqueta liberada: imprima e embale.', group: 'processando' },
  { key: 'retirada', label: 'Para retirada', hint: 'Etiqueta impressa, aguardando a coleta ou a postagem na agência.', group: 'processando' },
  { key: 'full', label: 'Full (ML envia)', hint: 'O Mercado Livre separa e envia do armazém dele. Só acompanhe.', group: 'outros' },
  { key: 'enviado', label: 'Enviados', hint: 'A caminho do comprador.', group: 'outros' },
  { key: 'entregue', label: 'Entregues', hint: 'Entregues ao comprador.', group: 'outros' },
  { key: 'cancelado', label: 'Cancelados', hint: 'Cancelados no canal ou no Synk. O estoque já voltou.', group: 'outros' },
]

const LOGISTICA: Record<string, string> = {
  fulfillment: 'Full',
  self_service: 'Flex',
  drop_off: 'Agência',
  xd_drop_off: 'Agência Mercado Livre',
  cross_docking: 'Coleta',
  turbo: 'Turbo',
  default: 'Correios',
}

const SUBSTATUS: Record<string, string> = {
  buffered: 'Aguardando liberação',
  ready_to_print: 'Etiqueta pronta',
  printed: 'Etiqueta impressa',
  invoice_pending: 'Aguardando NF-e',
  in_pickup_list: 'Na lista de coleta',
  ready_for_pickup: 'Pronto para coleta',
  ready_for_dropoff: 'Levar à agência',
  dropped_off: 'Postado na agência',
  picked_up: 'Coletado',
  in_hub: 'No centro de distribuição',
  packed: 'Embalado',
  in_packing_list: 'Em embalagem',
  waiting_for_withdrawal: 'Aguardando retirada',
  delayed: 'Atrasado',
  out_for_delivery: 'Saiu para entrega',
  receiver_absent: 'Destinatário ausente',
}

const STATUS_ENVIO: Record<string, string> = {
  pending: 'Pendente',
  handling: 'Em preparação',
  ready_to_ship: 'Pronto para envio',
  shipped: 'Enviado',
  delivered: 'Entregue',
  not_delivered: 'Não entregue',
  cancelled: 'Cancelado',
}

const dateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null

function logisticLabel(c: CanalPedido) {
  const s = c.shipment
  if (!s) return 'A combinar'
  if (s.logisticType && LOGISTICA[s.logisticType]) return LOGISTICA[s.logisticType]
  if (s.mode === 'me2') return 'Mercado Envios'
  return 'Envio próprio'
}

/** Quanto falta para o prazo de despacho */
function deadline(iso?: string | null): { text: string; late: boolean; soon: boolean } | null {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return { text: 'Prazo vencido', late: true, soon: true }
  const m = Math.floor(ms / 60000)
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  return { text: `Expira em ${d}d ${h}h ${m % 60}m`, late: false, soon: ms < 24 * 3600 * 1000 }
}

// ── Barra lateral ─────────────────────────────────────────────

export function FluxoSidebar({ pedidos, value, onChange }: {
  pedidos: Pedido[]
  value: FluxoFiltro
  onChange: (v: FluxoFiltro) => void
}) {
  const counts = useMemo(() => {
    const c = {} as Record<EtapaPedido, number>
    for (const e of ETAPAS) c[e.key] = 0
    for (const p of pedidos) if (p.etapa) c[p.etapa] += 1
    return c
  }, [pedidos])

  const item = (key: FluxoFiltro, label: string, count: number, accent = false) => (
    <button
      key={key}
      type="button"
      onClick={() => onChange(key)}
      className={cn(
        'flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-[13px] transition-colors',
        value === key ? 'bg-synk-indigo-light font-semibold text-synk-indigo' : 'text-[#475569] hover:bg-[#F1F5F9]',
      )}
    >
      <span>{label}</span>
      <span className={cn('font-mono text-[12px]', accent && count > 0 ? 'font-bold text-[#EF4444]' : 'text-[#94A3B8]')}>{count}</span>
    </button>
  )

  return (
    <nav aria-label="Etapas dos pedidos" className="flex flex-col gap-4 rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <div className="flex flex-col gap-0.5">
        {item('todos', 'Todos os pedidos', pedidos.length)}
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">Processando</p>
        {ETAPAS.filter((e) => e.group === 'processando').map((e) => item(e.key, e.label, counts[e.key], e.key === 'reservar'))}
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">Acompanhamento</p>
        {ETAPAS.filter((e) => e.group === 'outros').map((e) => item(e.key, e.label, counts[e.key]))}
      </div>
    </nav>
  )
}

// ── Lista de pedidos da etapa ─────────────────────────────────

export function FluxoLista({ etapa, pedidos, onUpdated, onOpen }: {
  etapa: EtapaPedido
  pedidos: Pedido[]
  onUpdated: (p: Pedido) => void
  onOpen: (p: Pedido) => void
}) {
  const info = ETAPAS.find((e) => e.key === etapa)!
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [printing, setPrinting] = useState<'pdf' | 'zpl' | null>(null)
  const printable = etapa === 'imprimir' || etapa === 'retirada'

  // Pedidos que saíram da etapa somem da seleção
  const ids = new Set(pedidos.map((p) => p.id))
  const chosen = [...selected].filter((id) => ids.has(id))
  const allChecked = pedidos.length > 0 && chosen.length === pedidos.length

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  async function print(format: 'pdf' | 'zpl', orderIds: string[]) {
    if (!orderIds.length) { toast.error('Selecione os pedidos'); return }
    setPrinting(format)
    const res = await orderLabelsAction(orderIds, format)
    setPrinting(null)
    if ('error' in res) { toast.error(res.error, { duration: 8000 }); return }
    downloadFile(res.base64, res.contentType, res.fileName)
    toast.success(orderIds.length === 1 ? 'Etiqueta gerada' : `${orderIds.length} etiquetas geradas`)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {printable && (
            <input
              type="checkbox"
              aria-label="Selecionar todos"
              checked={allChecked}
              onChange={() => setSelected(allChecked ? new Set() : new Set(pedidos.map((p) => p.id)))}
              className="size-4 accent-synk-indigo"
            />
          )}
          <div>
            <p className="text-[14px] font-semibold text-synk-navy">{info.label} <span className="font-mono text-[#94A3B8]">· {pedidos.length}</span></p>
            <p className="text-[12px] text-[#64748B]">{info.hint}</p>
          </div>
        </div>
        {printable && (
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-[#64748B]">Selecionados: {chosen.length}</span>
            <button
              type="button" disabled={!chosen.length || !!printing} onClick={() => print('pdf', chosen)}
              className="inline-flex items-center gap-1.5 rounded-md bg-synk-indigo px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-synk-indigo-hover disabled:opacity-50"
            >
              {printing === 'pdf' ? <Loader2 className="size-3.5 animate-spin" /> : <Printer className="size-3.5" strokeWidth={2} />}
              Imprimir etiquetas (PDF)
            </button>
            <button
              type="button" disabled={!chosen.length || !!printing} onClick={() => print('zpl', chosen)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-semibold text-synk-navy hover:bg-[#F8FAFC] disabled:opacity-50"
              title="Para impressora térmica (Zebra, Elgin…)"
            >
              {printing === 'zpl' && <Loader2 className="size-3.5 animate-spin" />}
              ZPL (térmica)
            </button>
          </div>
        )}
      </div>

      {pedidos.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-[#E2E8F0] bg-white py-16 text-center">
          <Package className="size-10 text-[#CBD5E1]" strokeWidth={1.5} />
          <p className="text-[15px] font-semibold text-synk-navy">Nenhum pedido nesta etapa</p>
        </div>
      ) : (
        pedidos.map((p) => (
          <PedidoCanalCard
            key={p.id}
            pedido={p}
            checkable={printable}
            checked={selected.has(p.id)}
            onToggle={() => toggle(p.id)}
            onPrint={() => print('pdf', [p.id])}
            printing={!!printing}
            onUpdated={onUpdated}
            onOpen={() => onOpen(p)}
          />
        ))
      )}
    </div>
  )
}

function PedidoCanalCard({ pedido: p, checkable, checked, onToggle, onPrint, printing, onUpdated, onOpen }: {
  pedido: Pedido
  checkable: boolean
  checked: boolean
  onToggle: () => void
  onPrint: () => void
  printing: boolean
  onUpdated: (p: Pedido) => void
  onOpen: () => void
}) {
  const c = p.canal
  const [busy, setBusy] = useState<'refresh' | 'release' | null>(null)
  if (!c) return null
  const s = c.shipment
  const due = p.etapa && ['reservar', 'emitir', 'enviar', 'imprimir', 'retirada'].includes(p.etapa)
    ? deadline(s?.handlingLimit)
    : null
  const items = c.items ?? []
  const qty = items.reduce((a, i) => a + i.quantity, 0)

  async function refresh() {
    setBusy('refresh')
    const res = await refreshChannelOrderAction(p.id)
    setBusy(null)
    if ('error' in res) { toast.error(res.error); return }
    onUpdated(res)
    toast.success('Pedido atualizado')
  }

  async function release() {
    setBusy('release')
    const res = await releaseStockAction(p.id)
    setBusy(null)
    if ('error' in res) { toast.error(res.error); return }
    onUpdated(res)
    toast.success(`Pedido #${p.numero} liberado para envio`)
  }

  return (
    <article className={cn('overflow-hidden rounded-lg border bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]', checked ? 'border-synk-indigo' : 'border-[#E2E8F0]')}>
      {/* Cabeçalho */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#F1F5F9] bg-[#F8F9FC] px-4 py-2.5 text-[13px]">
        {checkable && (
          <input type="checkbox" aria-label={`Selecionar pedido ${p.numero}`} checked={checked} onChange={onToggle} className="size-4 accent-synk-indigo" />
        )}
        <button type="button" onClick={onOpen} className="font-mono font-semibold text-synk-indigo hover:underline">#{p.numero}</button>
        <span className="text-[#64748B]">Logística: <b className="font-medium text-synk-navy">{logisticLabel(c)}</b></span>
        {c.packId && <span className="rounded-sm bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-medium text-[#92400E]">Carrinho</span>}
        <span className="ml-auto flex items-center gap-3 text-[#64748B]">
          <span className="font-medium text-synk-navy">{p.origem?.canal}</span>
          <span className="text-[#CBD5E1]">|</span>
          <span>Mercado Livre</span>
        </span>
      </header>

      <div className="grid gap-4 px-4 py-3 text-[13px] lg:grid-cols-[minmax(0,2.4fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_auto]">
        {/* Itens */}
        <div className="flex flex-col gap-2.5">
          {items.map((it, i) => (
            <div key={i} className="flex gap-3">
              <Thumb src={it.thumbnail} />
              <div className="min-w-0">
                <p className="line-clamp-2 text-synk-navy" title={it.title}>{it.title}</p>
                <p className="text-[12px] text-[#64748B]">
                  {it.sku && <span className="font-mono text-synk-indigo">{it.sku}</span>}
                  {it.variation && <span> · {it.variation}</span>}
                </p>
                <p className="text-[12px] text-[#475569]">
                  <b className={cn(it.quantity > 1 && 'text-[#14B87E]')}>× {it.quantity}</b> · {formatBRL(it.unitPrice)}
                </p>
              </div>
            </div>
          ))}
          {!!c.stockShort?.length && !c.stockReleased && (
            <p className="flex items-start gap-1.5 rounded-md bg-[#FEF2F2] px-2.5 py-1.5 text-[12px] text-[#B91C1C]">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" strokeWidth={2} />
              Sem estoque: {c.stockShort.map((x) => `${x.sku} (faltam ${x.missing})`).join(', ')}
            </p>
          )}
        </div>

        {/* Valor */}
        <div>
          <p className="font-mono font-semibold text-synk-navy">{formatBRL(c.total ?? p.total)}</p>
          <p className="text-[12px] text-[#64748B]">{qty} {qty === 1 ? 'item' : 'itens'}</p>
          {!!c.saleFee && <p className="text-[12px] text-[#94A3B8]">Tarifa {formatBRL(c.saleFee)}</p>}
        </div>

        {/* Comprador */}
        <div className="min-w-0">
          <p className="truncate font-medium text-synk-navy">{c.buyer?.name || p.cliente || c.buyer?.nickname || 'Comprador'}</p>
          {c.buyer?.nickname && c.buyer.name && <p className="truncate text-[12px] text-[#94A3B8]">{c.buyer.nickname}</p>}
          {(c.city || c.state) && (
            <p className="flex items-center gap-1 text-[12px] text-[#64748B]">
              <MapPin className="size-3" strokeWidth={2} />{[c.city, c.state].filter(Boolean).join(', ')}
            </p>
          )}
        </div>

        {/* Pedido no ML + datas */}
        <div className="min-w-0 text-[12px] text-[#64748B]">
          <p className="font-mono text-[13px] text-synk-navy">{c.packId ?? c.orderId}</p>
          {c.packId && <p className="font-mono">Venda {c.orderId}</p>}
          {s?.substatus && SUBSTATUS[s.substatus] && (
            <span className="mt-1 inline-block rounded-sm bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-medium text-[#475569]">{SUBSTATUS[s.substatus]}</span>
          )}
          {c.paidAt && <p className="mt-1">Pago<br /><span className="text-synk-navy">{dateTime(c.paidAt)}</span></p>}
          {s?.handlingLimit && <p className="mt-1">Despachar até<br /><span className="text-synk-navy">{dateTime(s.handlingLimit)}</span></p>}
          {due && <p className={cn('mt-0.5 font-semibold', due.soon ? 'text-[#EF4444]' : 'text-[#64748B]')}>{due.text}</p>}
        </div>

        {/* Envio */}
        <div className="min-w-0 text-[12px] text-[#64748B]">
          <p className="flex items-center gap-1 text-[13px] font-medium text-synk-navy"><Truck className="size-3.5" strokeWidth={2} />{s?.method || logisticLabel(c)}</p>
          {s?.status && <p>{STATUS_ENVIO[s.status] ?? s.status}</p>}
          {s?.trackingNumber && <p className="mt-1">Nº de rastreio:<br /><span className="font-mono text-synk-navy">{s.trackingNumber}</span></p>}
        </div>

        {/* Ações */}
        <div className="flex flex-col items-start gap-1.5 text-[12px] lg:items-end">
          {(p.etapa === 'imprimir' || p.etapa === 'retirada') && (
            <button type="button" disabled={printing} onClick={onPrint} className="inline-flex items-center gap-1 font-semibold text-synk-indigo hover:underline disabled:opacity-50">
              <Printer className="size-3.5" strokeWidth={2} />{p.etapa === 'retirada' ? 'Reimprimir etiqueta' : 'Imprimir etiqueta'}
            </button>
          )}
          {p.etapa === 'reservar' && (
            <button type="button" disabled={!!busy} onClick={release} className="inline-flex items-center gap-1 font-semibold text-synk-indigo hover:underline disabled:opacity-50" title="A mercadoria está disponível: segue para o envio">
              {busy === 'release' ? <Loader2 className="size-3.5 animate-spin" /> : <Unlock className="size-3.5" strokeWidth={2} />}Liberar para envio
            </button>
          )}
          {p.etapa === 'emitir' && (
            <span className="inline-flex items-center gap-1 text-[#B45309]" title="A emissão de NF-e pelo Synk ainda não está disponível">
              <FileText className="size-3.5" strokeWidth={2} />Emita a NF-e no ML
            </span>
          )}
          <button type="button" disabled={!!busy} onClick={refresh} className="inline-flex items-center gap-1 text-[#475569] hover:text-synk-indigo disabled:opacity-50">
            {busy === 'refresh' ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" strokeWidth={2} />}Atualizar
          </button>
          <button type="button" onClick={onOpen} className="text-[#475569] hover:text-synk-indigo">Detalhes</button>
          {c.url && (
            <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#475569] hover:text-synk-indigo">
              Ver no ML<ExternalLink className="size-3" strokeWidth={2} />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

function Thumb({ src }: { src?: string | null }) {
  const [broken, setBroken] = useState(false)
  return (
    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
      {src && !broken
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={src} alt="" onError={() => setBroken(true)} className="size-full object-cover" />
        : <ShoppingBag className="size-5 text-[#CBD5E1]" strokeWidth={1.5} />}
    </div>
  )
}

function downloadFile(base64: string, contentType: string, fileName: string) {
  const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: contentType }))
  if (contentType.includes('pdf')) {
    // PDF abre numa aba para imprimir direto
    const w = window.open(url, '_blank')
    if (!w) triggerDownload(url, fileName)
  } else {
    triggerDownload(url, fileName)
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function triggerDownload(url: string, fileName: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
}
