import { cookies } from 'next/headers'
import {
  ACCESS_COOKIE, REFRESH_COOKIE, accessCookieOptions, refreshCookieOptions,
} from './session-cookies'

export async function createSession(accessToken: string, refreshToken: string) {
  const store = await cookies()
  store.set(ACCESS_COOKIE, accessToken, accessCookieOptions())
  store.set(REFRESH_COOKIE, refreshToken, refreshCookieOptions())
}

export async function deleteSession() {
  const store = await cookies()
  store.delete(ACCESS_COOKIE)
  store.delete(REFRESH_COOKIE)
}
