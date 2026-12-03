/** Builds the sign-in message. Browser-safe: used by the website and by the server's tests. */
import { createSiweMessage } from 'viem/siwe'

export const ARC_CHAIN_ID = 5042002
export const SIGN_IN_STATEMENT = 'Sign in to NaiKiDukaan to manage your bookings. This is free and does not send any funds.'

export function buildSignInMessage(args: { address: `0x${string}`; domain: string; uri: string; nonce: string; now?: Date }): string {
  const issuedAt = args.now ?? new Date()
  return createSiweMessage({
    address: args.address,
    chainId: ARC_CHAIN_ID,
    domain: args.domain,
    nonce: args.nonce,
    uri: args.uri,
    version: '1',
    statement: SIGN_IN_STATEMENT,
    issuedAt,
    expirationTime: new Date(issuedAt.getTime() + 10 * 60_000),
  })
}
