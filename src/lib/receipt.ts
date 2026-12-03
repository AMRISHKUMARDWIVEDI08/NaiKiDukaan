/**
 * receipt.ts: data for a downloadable NaiKiDukaan payment receipt.
 *
 * A receipt can only be built from a VERIFIED payment: either the live result of
 * the payment sheet (after the transaction receipt and the USDC Transfer log were
 * both checked) or a booking stored with status "paid" (which the app sets only
 * after that same check). Anything else returns null, so pending and failed
 * bookings can never produce a paid receipt. Nothing here is mocked: every field
 * is copied from the booking / verified transaction.
 */
import type { CartItem } from '@/types'
import type { Booking } from '@/lib/bookings'

export const ARC_EXPLORER = 'https://explorer.testnet.arc.io'

export interface ReceiptLine {
  name: string
  qty: number
  /** line total in USDC, 2 decimals */
  lineUsdc: string
}

export interface ReceiptData {
  /** booking reference, e.g. BK-LX2K9-AB3F */
  reference: string
  customerName: string
  items: ReceiptLine[]
  /** as entered at checkout, "YYYY-MM-DD" and "HH:MM" */
  appointmentDate: string
  appointmentTime: string
  /** total in USDC, e.g. "0.80" */
  totalUsdc: string
  txHash: string
  explorerUrl: string
  payerWallet: string
  /** ISO time the payment was verified */
  paidAtIso: string
}

const HASH_RE = /^0x[0-9a-fA-F]{64}$/
const ADDR_RE = /^0x[0-9a-fA-F]{40}$/
const AMOUNT_RE = /^\d+(\.\d{1,2})?$/

const lineTotal = (price: string, qty: number) => (Math.round(parseFloat(price) * 100) * qty / 100).toFixed(2)

interface Source {
  reference?: string
  customerName: string
  items: CartItem[]
  appointmentDate: string
  appointmentTime: string
  totalUsdc: string
  txHash?: string
  payerWallet?: string
  paidAtIso?: string
  /** service name resolver (defaults to the English catalogue name) */
  nameOf?: (item: CartItem) => string
}

function build(s: Source): ReceiptData | null {
  const { reference, txHash, payerWallet, paidAtIso } = s
  if (!reference || !txHash || !payerWallet || !paidAtIso) return null
  if (!HASH_RE.test(txHash) || !ADDR_RE.test(payerWallet)) return null
  if (Number.isNaN(Date.parse(paidAtIso))) return null
  if (!AMOUNT_RE.test(s.totalUsdc) || parseFloat(s.totalUsdc) <= 0) return null
  if (!s.customerName.trim() || s.items.length === 0) return null
  return {
    reference,
    customerName: s.customerName.trim(),
    items: s.items.map(i => ({
      name: (s.nameOf ? s.nameOf(i) : i.service.name),
      qty: i.qty,
      lineUsdc: lineTotal(i.service.price, i.qty),
    })),
    appointmentDate: s.appointmentDate,
    appointmentTime: s.appointmentTime,
    totalUsdc: s.totalUsdc,
    txHash,
    explorerUrl: `${ARC_EXPLORER}/tx/${txHash}`,
    payerWallet,
    paidAtIso,
  }
}

/** Receipt for a stored booking. Only a booking marked "paid" qualifies. */
export function receiptFromBooking(b: Booking): ReceiptData | null {
  if (b.status !== 'paid') return null
  return build({
    reference: b.id,
    customerName: b.customerName,
    items: b.items,
    appointmentDate: b.appointmentDate,
    appointmentTime: b.appointmentTime,
    totalUsdc: b.totalUsdc,
    txHash: b.txHash,
    payerWallet: b.walletAddress,
    paidAtIso: b.paidAt,
  })
}

/** Receipt right after the payment sheet verified the receipt AND the Transfer log. */
export function receiptFromVerifiedPayment(p: {
  verified: boolean
  reference?: string
  customerName?: string
  items: CartItem[]
  appointmentDate?: string
  appointmentTime?: string
  totalUsdc: string
  txHash?: string
  payerWallet?: string
  paidAtIso?: string
}): ReceiptData | null {
  if (!p.verified || !p.customerName || !p.appointmentDate || !p.appointmentTime) return null
  return build({
    reference: p.reference,
    customerName: p.customerName,
    items: p.items,
    appointmentDate: p.appointmentDate,
    appointmentTime: p.appointmentTime,
    totalUsdc: p.totalUsdc,
    txHash: p.txHash,
    payerWallet: p.payerWallet,
    paidAtIso: p.paidAtIso,
  })
}

/** "2026-10-28" + "14:30" -> "28 Oct 2026, 14:30" (no time-zone conversion: shown as entered). */
export function formatAppointment(date: string, time: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const d = m ? `${parseInt(m[3], 10)} ${months[parseInt(m[2], 10) - 1] ?? m[2]} ${m[1]}` : date
  return `${d}, ${time}`
}

/** Payment time in India time, e.g. "3 Dec 2026, 18:42:07 IST". */
export function formatPaidAt(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso))
  const g = (t: string) => parts.find(p => p.type === t)?.value ?? ''
  return `${g('day')} ${g('month')} ${g('year')}, ${g('hour')}:${g('minute')}:${g('second')} IST`
}

export const receiptFileName = (r: ReceiptData, ext: 'pdf' | 'jpg') => `NaiKiDukaan-Receipt-${r.reference}.${ext}`

/** Save a Blob as a file. Works in mobile Chrome, Brave and Safari 13+ (anchor download). */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(url)
  }, 4000)
}
