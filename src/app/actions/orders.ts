'use server'

import { redirect } from 'next/navigation'
import { SESSION_EXPIRED_PATH } from '@/lib/session-cookies'
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from '@/lib/api'
import type { Pedido, PedidoItem, StatusPedido } from '@/components/orders/types'

function handleAuth(err: unknown): never {
  if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
  throw err
}

export interface OrderDetail extends Pedido {
  descontoGlobal?: number
  items: Array<{
    id: string
    productId: string | null
    serviceId: string | null
    tipo: 'produto' | 'servico'
    nome: string
    sku: string
    preco: number
    qtd: number
    desconto: number
    total: number
  }>
}

export async function listOrdersAction(params: Record<string, string> = {}): Promise<Pedido[]> {
  const qs = new URLSearchParams(params).toString()
  try {
    return await apiGet<Pedido[]>(`/orders${qs ? '?' + qs : ''}`)
  } catch (err) {
    return handleAuth(err)
  }
}

export async function getOrderAction(id: string): Promise<OrderDetail> {
  try {
    return await apiGet<OrderDetail>(`/orders/${id}`)
  } catch (err) {
    return handleAuth(err)
  }
}

interface OrderPayload {
  clientId?: string
  status: StatusPedido
  obs: string
  descontoGlobal: number
  formaPagamento: string
  dataPagamento: string
  items: PedidoItem[]
  pago?: boolean
}

function buildOrderBody(data: OrderPayload) {
  return {
    clientId: data.clientId || undefined,
    status: data.status,
    obs: data.obs || undefined,
    descontoGlobal: data.descontoGlobal || undefined,
    formaPagamento: data.formaPagamento || undefined,
    dataPagamento: data.dataPagamento || undefined,
    pago: data.pago || undefined,
    items: data.items.map((i) => ({
      productId: i.tipo === 'servico' ? undefined : i.prodId,
      serviceId: i.tipo === 'servico' ? i.prodId : undefined,
      qtd: i.qtd,
      desconto: i.desconto ? (parseFloat(i.desconto.replace(/\./g, '').replace(',', '.')) || undefined) : undefined,
    })),
  }
}

export async function createOrderAction(data: OrderPayload): Promise<Pedido> {
  try {
    return await apiPost<Pedido>('/orders', buildOrderBody(data))
  } catch (err) {
    return handleAuth(err)
  }
}

export async function updateOrderFullAction(id: string, data: OrderPayload): Promise<Pedido> {
  try {
    return await apiPatch<Pedido>(`/orders/${id}`, buildOrderBody(data))
  } catch (err) {
    return handleAuth(err)
  }
}

export async function updateOrderAction(
  id: string,
  dto: { status?: StatusPedido; obs?: string },
): Promise<Pedido> {
  try {
    return await apiPatch<Pedido>(`/orders/${id}`, dto)
  } catch (err) {
    return handleAuth(err)
  }
}

export async function deleteOrderAction(id: string): Promise<void> {
  try {
    await apiDelete(`/orders/${id}`)
  } catch (err) {
    handleAuth(err)
  }
}

// ── Fluxo de pedidos dos canais (Mercado Livre) ──────────────

export interface OrderLabelFile {
  fileName: string
  contentType: string
  base64: string
}

/** Etiquetas de envio dos pedidos (PDF ou ZPL). */
export async function orderLabelsAction(
  orderIds: string[],
  format: 'pdf' | 'zpl',
): Promise<OrderLabelFile | { error: string }> {
  try {
    return await apiPost<OrderLabelFile>('/channel-orders/labels', { orderIds, format })
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return { error: err instanceof ApiError ? err.message : 'Não foi possível gerar as etiquetas.' }
  }
}

/** Busca o pedido de novo no canal (status, envio, rastreio). */
export async function refreshChannelOrderAction(id: string): Promise<Pedido | { error: string }> {
  try {
    await apiPost(`/channel-orders/${id}/refresh`, {})
    return await apiGet<Pedido>(`/orders/${id}`)
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return { error: err instanceof ApiError ? err.message : 'Não foi possível atualizar o pedido.' }
  }
}

/** Tira o pedido de "Para reservar": a mercadoria está disponível. */
export async function releaseStockAction(id: string): Promise<Pedido | { error: string }> {
  try {
    return await apiPost<Pedido>(`/orders/${id}/release-stock`, {})
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
    return { error: err instanceof ApiError ? err.message : 'Não foi possível liberar o pedido.' }
  }
}
