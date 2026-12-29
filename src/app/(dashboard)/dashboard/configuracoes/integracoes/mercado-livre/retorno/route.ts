import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { ApiError, apiPost } from '@/lib/api'
import { SESSION_EXPIRED_PATH } from '@/lib/session-cookies'
import type { IntegrationAccount } from '@/app/actions/integrations'

const BACK = '/dashboard/configuracoes/integracoes'

/**
 * Volta do login no Mercado Livre (a API repassa o navegador para cá).
 * Conclui a conexão com a sessão de quem está logado e volta para a tela de
 * integrações com o resultado.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const code = params.get('code')
  const state = params.get('state')

  let target: string
  if (!code || !state) {
    target = `${BACK}?ml_erro=${encodeURIComponent(params.get('error') ?? 'O Mercado Livre não concluiu a autorização.')}`
  } else {
    try {
      const account = await apiPost<IntegrationAccount>('/integrations/mercado_livre/complete', { code, state })
      target = `${BACK}?ml_conectado=${encodeURIComponent(account.shopName ?? account.description)}`
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) redirect(SESSION_EXPIRED_PATH)
      const message = err instanceof ApiError && err.status < 500
        ? err.message
        : 'Não foi possível concluir a conexão com o Mercado Livre. Tente de novo.'
      target = `${BACK}?ml_erro=${encodeURIComponent(message)}`
    }
  }
  redirect(target)
}
