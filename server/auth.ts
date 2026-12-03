/**
 * Wallet sign-in (Sign-In with Ethereum, EIP-4361). The server issues a one-time
 * nonce, the wallet signs a readable message, and the server verifies the signature
 * before issuing a session cookie. Nothing secret ever leaves the wallet: only a
 * message signature is sent, never a seed phrase or private key.
 */
import { randomBytes } from 'node:crypto'
import { parseSiweMessage, validateSiweMessage } from 'viem/siwe'
import { ARC_CHAIN_ID, SIGN_IN_STATEMENT } from '../src/shared/siwe.js'
import type { Deps } from './deps.js'
import { HttpError, json, readJson } from './http.js'
import { clearedCookie, sessionCookie, signSession } from './session.js'

const NONCE_MINUTES = 10

/** The domain the signed message must name: the site the browser is actually on. */
export function expectedDomain(req: Request, deps: Deps): string {
  const origin = req.headers.get('origin')
  if (origin) {
    if (deps.config.allowedOrigins.length && !deps.config.allowedOrigins.includes(origin)) {
      throw new HttpError(403, 'This site is not allowed to sign in.')
    }
    return new URL(origin).host
  }
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!host) throw new HttpError(400, 'Missing host')
  return host
}

export async function issueNonce(deps: Deps): Promise<Response> {
  const { sql } = deps
  const nonce = randomBytes(16).toString('hex')
  const expires = new Date(deps.now().getTime() + NONCE_MINUTES * 60_000)
  await sql`delete from auth_nonces where expires_at < now() - interval '1 day'`
  await sql`insert into auth_nonces (nonce, expires_at) values (${nonce}, ${expires})`
  return json({ nonce, statement: SIGN_IN_STATEMENT, chainId: ARC_CHAIN_ID })
}

export async function verifySignIn(req: Request, deps: Deps): Promise<Response> {
  const { sql, chain, config } = deps
  const body = await readJson(req)
  const message = typeof body.message === 'string' ? body.message : ''
  const signature = typeof body.signature === 'string' ? body.signature : ''
  if (!message || !/^0x[0-9a-fA-F]+$/.test(signature) || message.length > 2000) throw new HttpError(400, 'Missing message or signature')

  const parsed = parseSiweMessage(message)
  const domain = expectedDomain(req, deps)
  if (
    !parsed.address ||
    !parsed.nonce ||
    !validateSiweMessage({ message: parsed, domain, time: deps.now() }) ||
    parsed.chainId !== ARC_CHAIN_ID ||
    parsed.statement !== SIGN_IN_STATEMENT ||
    !parsed.expirationTime
  ) {
    throw new HttpError(401, 'The sign-in message is not valid. Please try again.')
  }
  if (parsed.expirationTime.getTime() - deps.now().getTime() > 15 * 60_000) throw new HttpError(401, 'Sign-in message lasts too long.')

  // Check the signature first, then burn the nonce so a message can be used once.
  const ok = await chain.verifySignature({ address: parsed.address, message, signature })
  if (!ok) throw new HttpError(401, 'The signature does not match this wallet.')
  const used = await sql`
    update auth_nonces set used_at = now()
    where nonce = ${parsed.nonce} and used_at is null and expires_at > now()
    returning nonce`
  if (used.length === 0) throw new HttpError(401, 'This sign-in request expired or was already used.')

  const wallet = parsed.address.toLowerCase()
  const token = signSession(config.sessionSecret, wallet, deps.now().getTime())
  return json(
    { address: wallet, isMerchant: config.owners.includes(wallet) },
    200,
    { 'set-cookie': sessionCookie(token, config.secureCookies) },
  )
}

export function signOut(deps: Deps): Response {
  return json({ ok: true }, 200, { 'set-cookie': clearedCookie(deps.config.secureCookies) })
}
