import { NextRequest, NextResponse } from 'next/server'
import {
  ACCESS_COOKIE, ADMIN_COOKIE, ADMIN_LOGIN_PATH, REFRESH_COOKIE,
  accessCookieOptions, isJwtExpired, refreshCookieOptions,
} from '@/lib/session-cookies'

const protectedPrefixes = ['/dashboard']
const authRoutes = ['/login', '/signup']
const FATURAS_PATH = '/dashboard/faturas'
const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/v1'

interface AuthTokens { accessToken: string; refreshToken: string }

export async function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return adminProxy(req)

  const isProtected = protectedPrefixes.some((p) => pathname.startsWith(p))
  const isAuthRoute = authRoutes.includes(pathname)

  if (!isProtected && !isAuthRoute) return NextResponse.next()

  // A API recusou a sessão (ex.: usuário removido, segredo do JWT trocado):
  // limpa os cookies e mostra o login, sem mandar de volta pro dashboard.
  if (isAuthRoute && searchParams.has('expired')) {
    return clearSession(NextResponse.next())
  }

  let accessToken = req.cookies.get(ACCESS_COOKIE)?.value
  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value
  let refreshed: AuthTokens | null = null

  // O access token vence antes do cookie. A renovação precisa acontecer aqui:
  // durante a renderização o Next não deixa gravar cookies, e a página
  // acabaria num vai-e-volta entre /login e /dashboard.
  if ((!accessToken || isJwtExpired(accessToken)) && refreshToken) {
    refreshed = await refreshTokens(refreshToken)
    accessToken = refreshed?.accessToken
  }

  const loggedIn = !!accessToken && !isJwtExpired(accessToken, 0)

  if (isProtected && !loggedIn) {
    return clearSession(NextResponse.redirect(new URL('/login', req.nextUrl)))
  }

  if (isAuthRoute && loggedIn) {
    return withSession(NextResponse.redirect(new URL('/dashboard', req.nextUrl)), refreshed)
  }

  // Trava por inadimplência: qualquer página de /dashboard exceto a de Faturas
  // redireciona pra lá quando a fatura do tenant está vencida. Falha aberta —
  // uma instabilidade de rede aqui não deve travar o app inteiro; a trava de
  // verdade continua sendo o guard global da API (TenantBillingGuard).
  if (isProtected && accessToken && pathname !== FATURAS_PATH) {
    const blocked = await checkBilling(accessToken)
    if (blocked) return withSession(NextResponse.redirect(new URL(FATURAS_PATH, req.nextUrl)), refreshed)
  }

  if (!loggedIn) return clearSession(NextResponse.next())
  if (!refreshed) return NextResponse.next()

  // Repassa os tokens novos para a renderização desta mesma requisição…
  const headers = new Headers(req.headers)
  headers.set('cookie', withCookies(req.headers.get('cookie'), {
    [ACCESS_COOKIE]: refreshed.accessToken,
    [REFRESH_COOKIE]: refreshed.refreshToken,
  }))
  // …e grava no navegador.
  return withSession(NextResponse.next({ request: { headers } }), refreshed)
}

/**
 * Painel do dono da plataforma: sessão própria (cookie synk_admin), sem
 * renovação — quando vence, entra de novo.
 */
function adminProxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl
  const isLogin = pathname === ADMIN_LOGIN_PATH
  const token = req.cookies.get(ADMIN_COOKIE)?.value
  const valid = !!token && !isJwtExpired(token, 0)

  if (isLogin) {
    if (searchParams.has('expired')) {
      const res = NextResponse.next()
      res.cookies.delete(ADMIN_COOKIE)
      return res
    }
    return valid ? NextResponse.redirect(new URL('/admin', req.nextUrl)) : NextResponse.next()
  }

  if (!valid) {
    const res = NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, req.nextUrl))
    if (token) res.cookies.delete(ADMIN_COOKIE)
    return res
  }
  return NextResponse.next()
}

/**
 * A API troca o refresh token a cada uso e invalida o anterior. Requisições
 * simultâneas (página + prefetches) com o mesmo token reaproveitam a mesma
 * renovação, senão a segunda derrubaria a sessão.
 */
const inflight = new Map<string, Promise<AuthTokens | null>>()

function refreshTokens(refreshToken: string): Promise<AuthTokens | null> {
  let pending = inflight.get(refreshToken)
  if (!pending) {
    pending = requestRefresh(refreshToken)
    inflight.set(refreshToken, pending)
    // Mantém o resultado por alguns segundos para as requisições que chegarem logo depois.
    void pending.finally(() => setTimeout(() => inflight.delete(refreshToken), 10_000))
  }
  return pending
}

async function requestRefresh(refreshToken: string): Promise<AuthTokens | null> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${refreshToken}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    return await res.json() as AuthTokens
  } catch {
    return null
  }
}

function withSession(res: NextResponse, tokens: AuthTokens | null) {
  if (tokens) {
    res.cookies.set(ACCESS_COOKIE, tokens.accessToken, accessCookieOptions())
    res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, refreshCookieOptions())
  }
  return res
}

function clearSession(res: NextResponse) {
  res.cookies.delete(ACCESS_COOKIE)
  res.cookies.delete(REFRESH_COOKIE)
  return res
}

/** Substitui (ou acrescenta) cookies no header `cookie` da requisição. */
function withCookies(header: string | null, values: Record<string, string>) {
  const pairs = (header ?? '')
    .split(';')
    .map((p) => p.trim())
    .filter((p) => p && !(p.split('=')[0] in values))
  for (const [name, value] of Object.entries(values)) pairs.push(`${name}=${value}`)
  return pairs.join('; ')
}

async function checkBilling(accessToken: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/faturas/status`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })
    if (!res.ok) return false
    const data = await res.json() as { blocked?: boolean }
    return !!data.blocked
  } catch {
    return false
  }
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|.*\\.(?:png|svg|ico)$).*)'],
}
