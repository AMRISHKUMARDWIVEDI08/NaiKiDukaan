/**
 * receipt.ts: data for a downloadable NaiKiDukaan payment receipt.
 *
 * A receipt can only be built from a booking whose payment the SERVER has verified
 * on Arc Testnet (payment status "Paid"). Pending, failed, refund-pending and
 * refunded payments never produce a paid receipt. Nothing here is mocked: every
 * field is copied from the booking the server returned.
 *
 * Payment verified is not the same as appointment confirmed: the receipt prints the
 * real booking status (awaiting shop confirmation, confirmed or completed) separately.
 */
import type { BookingDto } from '@/shared/types'
import { instantToIst } from '@/shared/schedule'

export const ARC_EXPLORER = 'https://explorer.testnet.arc.io'

export interface ReceiptLine {
  name: string
  qty: number
  /** line total in USDC, 2 decimals */
  lineUsdc: string
}

export type ReceiptBookingStatus = 'awaiting_confirmation' | 'confirmed' | 'completed'

export interface ReceiptData {
  /** booking reference, e.g. BK-LX2K9-AB3F */
  reference: string
  customerName: string
  items: ReceiptLine[]
  /** India time, "YYYY-MM-DD" and "HH:MM" */
  appointmentDate: string
  appointmentTime: string
  /** total in USDC, e.g. "0.80" */
  totalUsdc: string
  txHash: string
  explorerUrl: string
  payerWallet: string
  /** ISO time of the verified payment (block time) */
  paidAtIso: string
  /** the shop's decision, kept separate from payment verification */
  bookingStatus: ReceiptBookingStatus
}

export const NAME_FALLBACK = 'Name not provided'
const HASH_RE = /^0x[0-9a-fA-F]{64}$/
const ADDR_RE = /^0x[0-9a-fA-F]{40}$/

/** Receipt for a booking. Only a booking with a server-verified payment qualifies. */
export function receiptFromBooking(b: BookingDto): ReceiptData | null {
  if (b.paymentStatus !== 'paid') return null
  if (b.bookingStatus !== 'awaiting_confirmation' && b.bookingStatus !== 'confirmed' && b.bookingStatus !== 'completed') return null
  const { paymentTxHash, payerWallet, paidAt } = b
  if (!paymentTxHash || !payerWallet || !paidAt) return null
  if (!HASH_RE.test(paymentTxHash) || !ADDR_RE.test(payerWallet) || Number.isNaN(Date.parse(paidAt))) return null
  if (b.items.length === 0) return null
  const ist = instantToIst(new Date(b.slotStart))
  return {
    reference: b.id,
    // the name the customer gave when booking (a snapshot); never blank on a receipt
    customerName: b.customerName.trim() || NAME_FALLBACK,
    items: b.items.map(i => ({ name: i.name, qty: i.qty, lineUsdc: i.lineUsdc })),
    appointmentDate: ist.date,
    appointmentTime: ist.time,
    totalUsdc: b.totalUsdc,
    txHash: paymentTxHash,
    explorerUrl: `${ARC_EXPLORER}/tx/${paymentTxHash}`,
    payerWallet,
    paidAtIso: paidAt,
    bookingStatus: b.bookingStatus,
  }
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

/** Letters and digits only, words joined by hyphens, at most 30 characters. Safe on every OS and browser. */
export function safeFilePart(text: string, fallback: string, max = 30): string {
  const ascii = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '')
  return ascii || fallback
}

/** NaiKiDukaan-Receipt-<Customer-Name>-<BookingReference>.pdf (or .jpg). */
export const receiptFileName = (r: ReceiptData, ext: 'pdf' | 'jpg') =>
  `NaiKiDukaan-Receipt-${safeFilePart(r.customerName, 'Customer')}-${safeFilePart(r.reference, 'Booking', 40)}.${ext}`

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
