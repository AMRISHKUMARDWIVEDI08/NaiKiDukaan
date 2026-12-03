/**
 * Arc Testnet verification done by the server. The browser's "payment succeeded"
 * message is never trusted: the server reads the transaction itself and checks the
 * USDC Transfer event (token contract, sender, recipient and exact amount).
 */
import { createPublicClient, decodeEventLog, http, parseAbiItem, type Hex } from 'viem'
import { ARC_CHAIN_ID, USDC_ADDRESS } from './config.js'

const TRANSFER = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)')

export type TransferCheck =
  | { status: 'ok'; from: string; blockNumber: bigint; blockTime: Date; txFrom: string }
  | { status: 'pending' }
  | { status: 'invalid'; reason: string }

export interface TransferQuery {
  hash: string
  /** Transfer event sender must be one of these (lowercase) */
  fromAnyOf: string[]
  /** Transfer event recipient (lowercase) */
  to: string
  /** exact amount in USDC base units (6 decimals) */
  units: bigint
  /** when set, the transaction's own sender must be one of these (lowercase) */
  txFromAnyOf?: string[]
}

/** Everything the API needs from the chain, so tests can replace it with a test double. */
export interface ChainPort {
  verifyTransfer(q: TransferQuery): Promise<TransferCheck>
  verifySignature(args: { address: string; message: string; signature: string }): Promise<boolean>
}

export function createChain(rpcUrl: string): ChainPort {
  const client = createPublicClient({
    chain: {
      id: ARC_CHAIN_ID,
      name: 'Arc Testnet',
      nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
      rpcUrls: { default: { http: [rpcUrl] } },
    },
    transport: http(rpcUrl),
  })

  return {
    async verifyTransfer(q) {
      const hash = q.hash as Hex
      let receipt
      try {
        receipt = await client.getTransactionReceipt({ hash })
      } catch (e) {
        const name = (e as { name?: string }).name ?? ''
        if (name.includes('NotFound')) return { status: 'pending' }
        throw e
      }
      if (receipt.status !== 'success') return { status: 'invalid', reason: 'The transaction failed on Arc Testnet.' }

      const chainId = await client.getChainId()
      if (chainId !== ARC_CHAIN_ID) return { status: 'invalid', reason: 'The server is not connected to Arc Testnet.' }

      const usdc = USDC_ADDRESS.toLowerCase()
      let matched: string | null = null
      for (const log of receipt.logs) {
        if (log.address.toLowerCase() !== usdc) continue
        try {
          const ev = decodeEventLog({ abi: [TRANSFER], data: log.data, topics: log.topics })
          const from = ev.args.from.toLowerCase()
          if (q.fromAnyOf.includes(from) && ev.args.to.toLowerCase() === q.to && ev.args.value === q.units) {
            matched = from
            break
          }
        } catch {
          // not a Transfer event
        }
      }
      if (!matched) {
        return { status: 'invalid', reason: 'No matching USDC Transfer (right token, sender, recipient and exact amount) in this transaction.' }
      }

      const tx = await client.getTransaction({ hash })
      const txFrom = tx.from.toLowerCase()
      if (q.txFromAnyOf && !q.txFromAnyOf.includes(txFrom)) {
        return { status: 'invalid', reason: 'The transaction was not sent from the shop wallet.' }
      }
      const block = await client.getBlock({ blockNumber: receipt.blockNumber })
      return {
        status: 'ok',
        from: matched,
        blockNumber: receipt.blockNumber,
        blockTime: new Date(Number(block.timestamp) * 1000),
        txFrom,
      }
    },

    async verifySignature({ address, message, signature }) {
      try {
        return await client.verifyMessage({ address: address as Hex, message, signature: signature as Hex })
      } catch {
        return false
      }
    },
  }
}
