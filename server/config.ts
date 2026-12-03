/**
 * Server settings, read from environment variables (never from browser code).
 * Required: DATABASE_URL, SESSION_SECRET.
 * Optional: MERCHANT_WALLET_ADDRESS, MERCHANT_OWNER_ADDRESSES, ARC_RPC_URL, ALLOWED_ORIGINS.
 * Help & Feedback email: RESEND_API_KEY, FEEDBACK_FROM_EMAIL, FEEDBACK_TO_EMAIL.
 */
export const ARC_CHAIN_ID = 5042002
export const USDC_ADDRESS = '0x3600000000000000000000000000000000000000'
export const USDC_DECIMALS = 6
export const EXPLORER_URL = 'https://explorer.testnet.arc.io'

/**
 * Public shop wallet from the repository (same value as src/lib/merchant.ts). It is
 * only a fallback: set MERCHANT_WALLET_ADDRESS (or VITE_BARBER_WALLET_ADDRESS) to
 * choose your own.
 */
const DEFAULT_MERCHANT_ADDRESS = '0xec6dd2224C75e2FC56462D56230a14106d6762fE'
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/

function address(raw: string | undefined): string | null {
  const v = raw?.trim()
  return v && ADDRESS_RE.test(v) ? v.toLowerCase() : null
}

/** Thrown when required server settings are missing. Carries the variable NAMES only, never values. */
export class ConfigError extends Error {
  constructor(public missing: string[]) {
    super(`Missing server settings: ${missing.join(', ')}`)
  }
}

export interface ServerConfig {
  databaseUrl: string
  sessionSecret: string
  rpcUrl: string
  /** the wallet customers pay (lowercase) */
  merchantWallet: string
  /** wallets allowed to use the merchant dashboard (lowercase) */
  owners: string[]
  allowedOrigins: string[]
  secureCookies: boolean
  /** Help & Feedback email: all three must be set or the form reports that it is not set up */
  feedbackTo: string | null
  feedbackFrom: string | null
  resendApiKey: string | null
}

export function loadConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const databaseUrl = env.DATABASE_URL?.trim()
  const sessionSecret = env.SESSION_SECRET?.trim()
  const missing: string[] = []
  if (!databaseUrl) missing.push('DATABASE_URL')
  if (!sessionSecret) missing.push('SESSION_SECRET')
  else if (sessionSecret.length < 24) missing.push('SESSION_SECRET (must be at least 24 characters)')
  if (missing.length || !databaseUrl || !sessionSecret) throw new ConfigError(missing)

  const merchantWallet =
    address(env.MERCHANT_WALLET_ADDRESS) ?? address(env.VITE_BARBER_WALLET_ADDRESS) ?? DEFAULT_MERCHANT_ADDRESS.toLowerCase()
  const ownerList = (env.MERCHANT_OWNER_ADDRESSES ?? '')
    .split(',')
    .map(s => address(s))
    .filter((a): a is string => a !== null)

  return {
    databaseUrl,
    sessionSecret,
    rpcUrl: env.ARC_RPC_URL?.trim() || 'https://rpc.testnet.arc.io',
    merchantWallet,
    owners: ownerList.length > 0 ? ownerList : [merchantWallet],
    allowedOrigins: (env.ALLOWED_ORIGINS ?? '').split(',').map(s => s.trim()).filter(Boolean),
    secureCookies: env.NODE_ENV === 'production' || Boolean(env.VERCEL),
    feedbackTo: env.FEEDBACK_TO_EMAIL?.trim() || null,
    feedbackFrom: env.FEEDBACK_FROM_EMAIL?.trim() || null,
    resendApiKey: env.RESEND_API_KEY?.trim() || null,
  }
}
