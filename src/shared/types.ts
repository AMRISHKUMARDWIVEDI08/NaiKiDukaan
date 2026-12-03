/** Shapes the booking API returns, shared by the server and the website. */

export type BookingStatus =
  | 'awaiting_payment'
  | 'awaiting_confirmation'
  | 'confirmed'
  | 'declined'
  | 'cancelled'
  | 'completed'

export type PaymentStatus = 'pending' | 'paid' | 'refund_pending' | 'refunded' | 'failed'

export interface BookingItemDto {
  serviceId: string
  name: string
  qty: number
  /** line total in USDC, e.g. "0.60" */
  lineUsdc: string
}

export interface RefundDto {
  txHash: string
  amountUsdc: string
  to: string
  /** block time of the refund transaction */
  at: string
  processedBy: string
  recordedAt: string
}

export interface BookingDto {
  id: string
  customerName: string
  customerWallet: string
  /** merchant view only: when the customer's current photo was set (null = no photo) */
  customerPhotoVersion: number | null
  items: BookingItemDto[]
  totalUsdc: string
  /** appointment start (ISO instant). Show it in Asia/Kolkata. */
  slotStart: string
  bookingStatus: BookingStatus
  paymentStatus: PaymentStatus
  holdExpiresAt: string | null
  submittedTxHash: string | null
  paymentTxHash: string | null
  payerWallet: string | null
  /** block time of the verified payment */
  paidAt: string | null
  decidedAt: string | null
  decisionNote: string | null
  cancelReason: string | null
  refund: RefundDto | null
  createdAt: string
}

export interface NotificationDto {
  id: number
  bookingId: string
  kind: string
  message: string
  createdAt: string
  readAt: string | null
}

export interface SlotDto {
  /** ISO instant */
  start: string
  /** IST "HH:mm" */
  time: string
}

/** 6-decimal USDC base units -> "12.50" (at least two decimals). */
export function unitsToUsdc(units: bigint): string {
  const s = units.toString().padStart(7, '0')
  const whole = s.slice(0, -6)
  let frac = s.slice(-6).replace(/0+$/, '')
  if (frac.length < 2) frac = frac.padEnd(2, '0')
  return `${whole}.${frac}`
}
