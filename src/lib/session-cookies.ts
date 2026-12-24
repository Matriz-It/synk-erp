/**
 * Nomes e opções dos cookies de sessão. Sem dependência de `next/headers`,
 * para ser usado tanto em server actions (session.ts) quanto no proxy.
 */
export const ACCESS_COOKIE = 'synk_access'
export const REFRESH_COOKIE = 'synk_refresh'

/** Para onde mandar quando a API recusa a sessão: o proxy limpa os cookies e mostra o login. */
export const SESSION_EXPIRED_PATH = '/login?expired=1'

const ACCESS_TTL_MS = 60 * 60 * 1000
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000

function baseOptions(ttlMs: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    expires: new Date(Date.now() + ttlMs),
    sameSite: 'lax' as const,
    path: '/',
  }
}

export const accessCookieOptions = () => baseOptions(ACCESS_TTL_MS)
export const refreshCookieOptions = () => baseOptions(REFRESH_TTL_MS)

/**
 * true se o JWT já venceu (ou vence nos próximos `skewSeconds`) ou não dá pra ler.
 * Só lê o `exp`: a assinatura continua sendo validada pela API.
 */
export function isJwtExpired(token: string, skewSeconds = 30): boolean {
  try {
    const payload = token.split('.')[1]
    if (!payload) return true
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const { exp } = JSON.parse(json) as { exp?: number }
    if (typeof exp !== 'number') return false
    return exp * 1000 <= Date.now() + skewSeconds * 1000
  } catch {
    return true
  }
}
