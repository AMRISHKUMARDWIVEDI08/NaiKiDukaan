/**
 * Merchant receiving wallet — single source of truth for payments, the receipt
 * check and the QR card.
 *
 * VITE_BARBER_WALLET_ADDRESS (from .env) wins when it is a valid address. The
 * default below is the same public address, kept as a fallback so hosts that
 * build without a .env file (e.g. a Git-connected Vercel project) never end up
 * with "Merchant address not configured". It is a public receiving address,
 * not a secret. If the merchant wallet ever changes, update BOTH the .env value
 * and DEFAULT_MERCHANT_ADDRESS (or the host's environment variable).
 */
export const DEFAULT_MERCHANT_ADDRESS = '0xec6dd2224C75e2FC56462D56230a14106d6762fE'

const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/
const fromEnv = import.meta.env.VITE_BARBER_WALLET_ADDRESS as string | undefined

export const MERCHANT_ADDRESS: string =
  fromEnv && ADDRESS_RE.test(fromEnv.trim()) ? fromEnv.trim() : DEFAULT_MERCHANT_ADDRESS
