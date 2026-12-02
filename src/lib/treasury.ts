/**
 * Treasury data: live USDC balances (Arc RPC) + transfer history (Arc explorer API)
 * for the shop wallet and the NaiKiDukaanTreasury contract.
 *
 * Everything here is public on-chain data. Nothing is invented: when a read
 * fails the screen shows an error, never a zero.
 */
import { createPublicClient, defineChain, erc20Abi, formatUnits, http, parseUnits } from 'viem'
import { MERCHANT_ADDRESS } from '@/lib/merchant'
import { USDC_SERVICES } from '@/data/services'

export const EXPLORER_URL = 'https://explorer.testnet.arc.io'
const RPC_URL = 'https://rpc.testnet.arc.io'
const USDC_ADDRESS = '0x3600000000000000000000000000000000000000'
const USDC_DECIMALS = 6
const PAGE_LIMIT = 5 // explorer pages fetched per address (about 50 transfers each)

/** Deployed NaiKiDukaanTreasury (Arc Testnet). Public address, safe as a fallback. */
export const DEFAULT_TREASURY_CONTRACT = '0xf5e04c5288200f4bAd2fAc406389eAF67500811c'
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/
const fromEnv = import.meta.env.VITE_TREASURY_CONTRACT_ADDRESS as string | undefined
export const TREASURY_CONTRACT_ADDRESS: string =
  fromEnv && ADDRESS_RE.test(fromEnv.trim()) ? fromEnv.trim() : DEFAULT_TREASURY_CONTRACT
export const SHOP_WALLET_ADDRESS: string = MERCHANT_ADDRESS

export const addressUrl = (a: string) => `${EXPLORER_URL}/address/${a}`
export const txUrl = (h: string) => `${EXPLORER_URL}/tx/${h}`

const arcChain = defineChain({
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
})
const client = createPublicClient({ chain: arcChain, transport: http(RPC_URL) })

export const fmtUsdc = (raw: bigint) => {
  const n = Number(formatUnits(raw, USDC_DECIMALS))
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

/* ------------------------------ balances ------------------------------ */
export interface Balances { wallet: bigint; contract: bigint; total: bigint }

export async function fetchBalances(): Promise<Balances> {
  const read = (who: string) =>
    client.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: 'balanceOf', args: [who as `0x${string}`] })
  const [wallet, contract] = await Promise.all([read(SHOP_WALLET_ADDRESS), read(TREASURY_CONTRACT_ADDRESS)])
  return { wallet, contract, total: wallet + contract }
}

/* ------------------------------ transfers ------------------------------ */
export type Direction = 'in' | 'out' | 'internal'
export interface Transfer {
  id: string
  hash: string
  timestamp: number // ms
  from: string
  to: string
  amount: bigint
  direction: Direction
}
export interface TransferResult { items: Transfer[]; complete: boolean }

interface RawTransfer {
  transaction_hash: string
  log_index: number
  timestamp: string
  from?: { hash?: string }
  to?: { hash?: string }
  token?: { address_hash?: string }
  total?: { value?: string }
}
interface Page { items: RawTransfer[]; next_page_params: Record<string, string | number> | null }

async function fetchAddressTransfers(address: string): Promise<{ raw: RawTransfer[]; complete: boolean }> {
  const raw: RawTransfer[] = []
  let params: Record<string, string | number> | null = null
  for (let page = 0; page < PAGE_LIMIT; page++) {
    const qs = new URLSearchParams({ type: 'ERC-20' })
    if (params) for (const [k, v] of Object.entries(params)) qs.set(k, String(v))
    const res = await fetch(`${EXPLORER_URL}/api/v2/addresses/${address}/token-transfers?${qs}`)
    if (!res.ok) throw new Error(`Explorer returned HTTP ${res.status}`)
    const data = (await res.json()) as Page
    raw.push(...data.items)
    params = data.next_page_params
    if (!params) return { raw, complete: true }
  }
  return { raw, complete: false }
}

export async function fetchTransfers(): Promise<TransferResult> {
  const own = new Set([SHOP_WALLET_ADDRESS.toLowerCase(), TREASURY_CONTRACT_ADDRESS.toLowerCase()])
  const [a, b] = await Promise.all([
    fetchAddressTransfers(SHOP_WALLET_ADDRESS),
    fetchAddressTransfers(TREASURY_CONTRACT_ADDRESS),
  ])
  const seen = new Map<string, Transfer>()
  for (const r of [...a.raw, ...b.raw]) {
    if (r.token?.address_hash?.toLowerCase() !== USDC_ADDRESS) continue
    const from = (r.from?.hash ?? '').toLowerCase()
    const to = (r.to?.hash ?? '').toLowerCase()
    if (!from || !to || !r.total?.value) continue
    const id = `${r.transaction_hash}:${r.log_index}`
    if (seen.has(id)) continue
    const fromOwn = own.has(from)
    const toOwn = own.has(to)
    seen.set(id, {
      id,
      hash: r.transaction_hash,
      timestamp: Date.parse(r.timestamp),
      from,
      to,
      amount: BigInt(r.total.value),
      direction: fromOwn && toOwn ? 'internal' : toOwn ? 'in' : 'out',
    })
  }
  const items = [...seen.values()].sort((x, y) => y.timestamp - x.timestamp)
  return { items, complete: a.complete && b.complete }
}

/* ------------------------------ analytics ------------------------------ */
export interface Stats {
  inflow: bigint
  outflow: bigint
  volume: bigint
  net: bigint
  customers: number
  orders: number
  avgOrder: bigint
}

export function computeStats(list: Transfer[]): Stats {
  let inflow = 0n
  let outflow = 0n
  let orders = 0
  const payers = new Set<string>()
  for (const t of list) {
    if (t.direction === 'in') { inflow += t.amount; orders++; payers.add(t.from) }
    else if (t.direction === 'out') outflow += t.amount
  }
  return {
    inflow,
    outflow,
    volume: inflow + outflow,
    net: inflow - outflow,
    customers: payers.size,
    orders,
    avgOrder: orders > 0 ? inflow / BigInt(orders) : 0n,
  }
}

export interface DayPoint { day: string; inflow: number; outflow: number }
const toNum = (raw: bigint) => Number(formatUnits(raw, USDC_DECIMALS))

/** Daily in/out totals (UTC days), oldest first, last 14 days that have activity. */
export function dailySeries(list: Transfer[]): DayPoint[] {
  const map = new Map<string, DayPoint>()
  for (const t of list) {
    if (t.direction === 'internal') continue
    const day = new Date(t.timestamp).toISOString().slice(0, 10)
    const p = map.get(day) ?? { day, inflow: 0, outflow: 0 }
    if (t.direction === 'in') p.inflow += toNum(t.amount)
    else p.outflow += toNum(t.amount)
    map.set(day, p)
  }
  return [...map.values()].sort((x, y) => x.day.localeCompare(y.day)).slice(-14)
}

export interface AmountSlice { amount: bigint; count: number; value: number; serviceIds: string[] }

/**
 * Inflow grouped by payment amount. A transfer carries no service id, so each
 * group is matched to the services whose price equals that amount (it can match
 * several, or none). It is a price match, not a record of what was ordered.
 */
export function amountBreakdown(list: Transfer[]): AmountSlice[] {
  const groups = new Map<string, AmountSlice>()
  for (const t of list) {
    if (t.direction !== 'in') continue
    const key = t.amount.toString()
    const g = groups.get(key) ?? { amount: t.amount, count: 0, value: 0, serviceIds: [] }
    g.count++
    g.value += toNum(t.amount)
    groups.set(key, g)
  }
  for (const g of groups.values()) {
    g.serviceIds = USDC_SERVICES.filter(s => parseUnits(s.price, USDC_DECIMALS) === g.amount).map(s => s.id)
  }
  return [...groups.values()].sort((x, y) => y.value - x.value)
}
