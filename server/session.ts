/**
 * Stateless signed session cookie. The wallet inside it was proven by a verified
 * signature at sign-in; the dashboard role is looked up on the server on every
 * request from the owner allowlist, never taken from the browser.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE = 'nkd_session'
const SESSION_HOURS = 24

const b64 = (b: Buffer) => b.toString('base64url')

export function signSession(secret: string, wallet: string, now = Date.now()): string {
  const payload = b64(Buffer.from(JSON.stringify({ w: wallet, exp: now + SESSION_HOURS * 3_600_000 })))
  const mac = b64(createHmac('sha256', secret).update(payload).digest())
  return `${payload}.${mac}`
}

/** Returns the signed-in wallet (lowercase) or null. */
export function readSession(secret: string, token: string | undefined, now = Date.now()): string | null {
  if (!token) return null
  const [payload, mac] = token.split('.')
  if (!payload || !mac) return null
  const expected = createHmac('sha256', secret).update(payload).digest()
  let given: Buffer
  try {
    given = Buffer.from(mac, 'base64url')
  } catch {
    return null
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { w?: string; exp?: number }
    if (typeof data.w !== 'string' || typeof data.exp !== 'number' || data.exp < now) return null
    return /^0x[0-9a-f]{40}$/.test(data.w) ? data.w : null
  } catch {
    return null
  }
}

export function sessionCookie(token: string, secure: boolean): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_HOURS * 3600}${secure ? '; Secure' : ''}`
}

export const clearedCookie = (secure: boolean) =>
  `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`
