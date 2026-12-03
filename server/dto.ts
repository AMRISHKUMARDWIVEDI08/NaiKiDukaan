import { unitsToUsdc, type BookingDto, type BookingStatus, type NotificationDto, type PaymentStatus } from '../src/shared/types.js'

type Row = Record<string, unknown>
const iso = (v: unknown) => (v ? new Date(v as string | Date).toISOString() : null)
const str = (v: unknown) => (v === null || v === undefined ? null : String(v))

export function bookingDto(r: Row): BookingDto {
  const items = (r.items as { serviceId: string; name: string; qty: number; unitUnits: string }[]).map(i => ({
    serviceId: i.serviceId,
    name: i.name,
    qty: i.qty,
    lineUsdc: unitsToUsdc(BigInt(i.unitUnits) * BigInt(i.qty)),
  }))
  return {
    id: String(r.id),
    customerName: String(r.customer_name),
    customerWallet: String(r.customer_wallet),
    customerPhotoVersion: r.photo_version === null || r.photo_version === undefined ? null : Number(r.photo_version),
    items,
    totalUsdc: unitsToUsdc(BigInt(r.total_units as string)),
    slotStart: iso(r.slot_start)!,
    bookingStatus: r.booking_status as BookingStatus,
    paymentStatus: r.payment_status as PaymentStatus,
    holdExpiresAt: iso(r.hold_expires_at),
    submittedTxHash: str(r.submitted_tx_hash),
    paymentTxHash: str(r.payment_tx_hash),
    payerWallet: str(r.payer_wallet),
    paidAt: iso(r.paid_at),
    decidedAt: iso(r.decided_at),
    decisionNote: str(r.decision_note),
    cancelReason: str(r.cancel_reason),
    refund: r.refund_tx_hash
      ? {
          txHash: String(r.refund_tx_hash),
          amountUsdc: unitsToUsdc(BigInt(r.refund_units as string)),
          to: String(r.refund_to),
          at: iso(r.refunded_at)!,
          processedBy: String(r.refund_processed_by),
          recordedAt: iso(r.refund_recorded_at)!,
        }
      : null,
    createdAt: iso(r.created_at)!,
  }
}

export function notificationDto(r: Row): NotificationDto {
  return {
    id: Number(r.id),
    bookingId: String(r.booking_id),
    kind: String(r.kind),
    message: String(r.message),
    createdAt: iso(r.created_at)!,
    readAt: iso(r.read_at),
  }
}
