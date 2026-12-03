/**
 * The booking API as one Web-standard handler: (Request) => Response.
 * Vercel (api/[...path].ts) and the local dev server both call it.
 */
import { HttpError, json, parseCookies } from './http.js'
import type { Deps } from './deps.js'
import { SESSION_COOKIE, readSession } from './session.js'
import { issueNonce, signOut, verifySignIn } from './auth.js'
import * as customer from './bookings.js'
import * as merchant from './merchant.js'
import * as profile from './profile.js'
import { submitFeedback } from './feedback.js'
import { requireOwner } from './merchant.js'

interface Ctx {
  req: Request
  url: URL
  m: RegExpMatchArray
  wallet: string | null
  deps: Deps
}
type Handler = (c: Ctx) => Promise<Response> | Response
interface Route {
  method: string
  re: RegExp
  run: Handler
  auth?: boolean
}

const need = (c: Ctx) => {
  if (!c.wallet) throw new HttpError(401, 'Sign in with your wallet first.')
  return c.wallet
}

const routes: Route[] = [
  { method: 'GET', re: /^\/api\/auth\/nonce$/, run: c => issueNonce(c.deps) },
  { method: 'POST', re: /^\/api\/auth\/verify$/, run: c => verifySignIn(c.req, c.deps) },
  { method: 'POST', re: /^\/api\/auth\/logout$/, run: c => signOut(c.deps) },
  {
    method: 'GET',
    re: /^\/api\/me$/,
    run: c => (c.wallet ? json({ address: c.wallet, isMerchant: c.deps.config.owners.includes(c.wallet) }) : json({ address: null, isMerchant: false })),
  },
  { method: 'POST', re: /^\/api\/feedback$/, run: c => submitFeedback(c.req, c.wallet, c.deps) },
  { method: 'GET', re: /^\/api\/profile$/, run: c => profile.getProfile(need(c), c.deps) },
  { method: 'PUT', re: /^\/api\/profile$/, run: c => profile.putProfile(c.req, need(c), c.deps) },
  { method: 'GET', re: /^\/api\/profile\/photo$/, run: c => profile.ownPhoto(need(c), c.deps) },
  {
    method: 'GET',
    re: /^\/api\/merchant\/customers\/(0x[0-9a-fA-F]{40})\/photo$/,
    run: c => {
      requireOwner(c.wallet, c.deps)
      return profile.customerPhotoForOwner(c.m[1], c.deps)
    },
  },
  { method: 'GET', re: /^\/api\/slots$/, run: c => customer.listSlots(c.url, c.deps) },
  { method: 'GET', re: /^\/api\/bookings$/, run: c => customer.listMine(need(c), c.deps) },
  { method: 'POST', re: /^\/api\/bookings$/, run: c => customer.createBooking(c.req, need(c), c.deps) },
  { method: 'POST', re: /^\/api\/bookings\/([\w-]+)\/verify-payment$/, run: c => customer.verifyPayment(c.req, c.m[1], need(c), c.deps) },
  { method: 'POST', re: /^\/api\/bookings\/([\w-]+)\/cancel$/, run: c => customer.cancelHold(c.m[1], need(c), c.deps) },
  { method: 'GET', re: /^\/api\/notifications$/, run: c => customer.listNotifications(need(c), c.deps) },
  { method: 'POST', re: /^\/api\/notifications\/read$/, run: c => customer.markNotificationsRead(need(c), c.deps) },
  { method: 'GET', re: /^\/api\/merchant\/bookings$/, run: c => merchant.listAll(c.wallet, c.deps) },
  {
    method: 'POST',
    re: /^\/api\/merchant\/bookings\/([\w-]+)\/(confirm|decline|cancel|complete)$/,
    run: c => merchant.decide(c.req, c.m[1], c.m[2] as 'confirm' | 'decline' | 'cancel' | 'complete', c.wallet, c.deps),
  },
  { method: 'POST', re: /^\/api\/merchant\/bookings\/([\w-]+)\/refund$/, run: c => merchant.recordRefund(c.req, c.m[1], c.wallet, c.deps) },
]

export function createApp(deps: Deps): (req: Request) => Promise<Response> {
  return async req => {
    try {
      const url = new URL(req.url)
      const path = url.pathname.replace(/\/+$/, '') || '/'
      const wallet = readSession(deps.config.sessionSecret, parseCookies(req.headers.get('cookie'))[SESSION_COOKIE], deps.now().getTime())
      let pathMatched = false
      for (const r of routes) {
        const m = path.match(r.re)
        if (!m) continue
        pathMatched = true
        if (r.method !== req.method) continue
        return await r.run({ req, url, m, wallet, deps })
      }
      return json({ error: pathMatched ? 'Method not allowed' : 'Not found' }, pathMatched ? 405 : 404)
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, ...e.extra }, e.status)
      console.error('API error:', (e as Error)?.message ?? e)
      return json({ error: 'Something went wrong on the server. Please try again.' }, 500)
    }
  }
}
