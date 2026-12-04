/** Adapts the Web-standard API handler to Node's (req, res), for Vercel and the local dev server. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createApp } from './app.js'
import { realDeps } from './deps.js'
import { ConfigError } from './config.js'

let app: ((req: Request) => Promise<Response>) | undefined

async function readBody(req: IncomingMessage & { body?: unknown }): Promise<string | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') return req.body
    if (req.body instanceof Uint8Array) return Buffer.from(req.body).toString('utf8')
    return JSON.stringify(req.body)
  }
  const chunks: Uint8Array[] = []
  for await (const chunk of req) chunks.push(chunk as Uint8Array)
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * The real API path. Normally req.url is the original path (/api/auth/nonce). When vercel.json
 * rewrites /api/* to this function, the original sub-path arrives as ?route=auth/nonce, so it
 * is put back here and the helper query parameter is removed.
 */
export function resolveApiUrl(rawUrl: string): string {
  const u = new URL(rawUrl, 'http://local')
  const route = u.searchParams.get('route')
  if (route !== null && (u.pathname === '/api/index' || u.pathname === '/api' || u.pathname === '/api/')) {
    u.searchParams.delete('route')
    const sub = route.replace(/^\/+|\/+$/g, '')
    return (sub ? `/api/${sub}` : '/api') + u.search
  }
  return u.pathname + u.search
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    if (!app) {
      try {
        app = createApp(realDeps())
      } catch (e) {
        if (!(e instanceof ConfigError)) throw e
        // Missing settings: say exactly which (names only) instead of a vague failure.
        const path = resolveApiUrl(req.url ?? '/').split('?')[0].replace(/\/+$/, '')
        if (path === '/api/health') return send(res, 200, { ok: false, configured: false, missing: e.missing })
        return send(res, 503, {
          error: 'The booking service is not set up on this site yet. The shop owner needs to add the server settings in Vercel.',
          code: 'not_configured',
          missing: e.missing,
        })
      }
    }
    const host = (req.headers['x-forwarded-host'] as string | undefined) ?? req.headers.host ?? 'localhost'
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
    const request = new Request(`https://${host}${resolveApiUrl(req.url ?? '/')}`, { method: req.method, headers, body: await readBody(req) })
    const response = await app(request)
    res.statusCode = response.status
    response.headers.forEach((value, key) => {
      if (key !== 'set-cookie') res.setHeader(key, value)
    })
    const cookies = response.headers.getSetCookie()
    if (cookies.length) res.setHeader('set-cookie', cookies)
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (e) {
    console.error('API error:', (e as Error)?.message ?? e)
    send(res, 500, { error: 'The booking service hit an unexpected error. Please try again.', code: 'server_error' })
  }
}
