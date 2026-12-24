'use server'

import { redirect } from 'next/navigation'
import { SESSION_EXPIRED_PATH } from '@/lib/session-cookies'
import { apiGet, apiPatch, apiPost, apiPut, ApiError } from '@/lib/api'
import type { Produto, Movimentacao, MovimentacaoGlobal, Componente } from '@/components/products/types'

interface ProductDetail extends Produto {
  movimentacoes: Movimentacao[]
  componentes?: Componente[]
}

function handleAuthError(err: unknown): never {
  if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
  throw err
}

export async function listProductsAction(params: Record<string, string> = {}): Promise<Produto[]> {
  const qs = new URLSearchParams(params).toString()
  try {
    return await apiGet<Produto[]>(`/products${qs ? '?' + qs : ''}`)
  } catch (err) {
    return handleAuthError(err)
  }
}

export async function getProductDetailAction(id: string): Promise<ProductDetail> {
  try {
    return await apiGet<ProductDetail>(`/products/${id}`)
  } catch (err) {
    return handleAuthError(err)
  }
}

export async function saveComponentsAction(
  productId: string,
  componentes: { materialId: string; quantidade: number; unidade: string }[],
): Promise<Componente[]> {
  try {
    return await apiPut<Componente[]>(`/products/${productId}/components`, { componentes })
  } catch (err) {
    return handleAuthError(err)
  }
}

export async function createProductAction(dto: {
  sku: string
  nome: string
  categoria: string
  preco: number
  precoCusto?: number | null
  isMateriaPrima?: boolean
  qtdInicial?: number
  qtdMin?: number
  foto?: string | null
  ativo?: boolean
}): Promise<Produto> {
  try {
    return await apiPost<Produto>('/products', dto)
  } catch (err) {
    return handleAuthError(err)
  }
}

export async function updateProductAction(
  id: string,
  dto: Partial<{ sku: string; nome: string; categoria: string; preco: number; precoCusto: number | null; qtdMin: number; foto: string | null; ativo: boolean; isMateriaPrima: boolean }>,
): Promise<Produto> {
  try {
    return await apiPatch<Produto>(`/products/${id}`, dto)
  } catch (err) {
    return handleAuthError(err)
  }
}

export async function createMovementAction(
  productId: string,
  dto: { tipo: 'entrada' | 'saida'; qtd: number; motivo: string },
): Promise<Movimentacao> {
  try {
    return await apiPost<Movimentacao>(`/products/${productId}/movements`, dto)
  } catch (err) {
    return handleAuthError(err)
  }
}

export async function listAllMovementsAction(params: {
  tipo?: 'entrada' | 'saida'
  productId?: string
} = {}): Promise<MovimentacaoGlobal[]> {
  try {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined)) as Record<string, string>
    ).toString()
    return await apiGet<MovimentacaoGlobal[]>(`/products/movements${qs ? '?' + qs : ''}`)
  } catch (err) {
    return handleAuthError(err)
  }
}
