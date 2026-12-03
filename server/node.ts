/** Adapts the Web-standard API handler to Node's (req, res), for Vercel and the local dev server. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createApp } from './app.js'
import { realDeps } from './deps.js'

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

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    app ??= createApp(realDeps())
    const host = (req.headers['x-forwarded-host'] as string | undefined) ?? req.headers.host ?? 'localhost'
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
    const request = new Request(`https://${host}${req.url ?? '/'}`, { method: req.method, headers, body: await readBody(req) })
    const response = await app(request)
    res.statusCode = response.status
    response.headers.forEach((value, key) => {
      if (key !== 'set-cookie') res.setHeader(key, value)
    })
    const cookies = response.headers.getSetCookie()
    if (cookies.length) res.setHeader('set-cookie', cookies)
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (e) {
    console.error('API startup error:', (e as Error)?.message ?? e)
    res.statusCode = 500
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ error: 'The booking service is not configured. Check the server environment variables.' }))
  }
}
