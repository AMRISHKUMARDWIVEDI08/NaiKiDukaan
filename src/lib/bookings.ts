/**
 * bookings.ts: client for the booking backend (server/ + Postgres).
 *
 * Bookings live on the server and belong to the signed-in wallet. Nothing about a
 * booking is kept in localStorage. Booking status and payment status are separate
 * fields, and both only change on the server after it has verified the real action.
 */
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { BookingDto, NotificationDto, SlotDto } from '@/shared/types'

export type { BookingDto, BookingStatus, PaymentStatus, NotificationDto, SlotDto } from '@/shared/types'

export const BOOKING_STATUS_LABEL: Record<BookingDto['bookingStatus'], string> = {
  awaiting_payment: 'Awaiting payment',
  awaiting_confirmation: 'Awaiting shop confirmation',
  confirmed: 'Confirmed',
  declined: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Completed',
}

export const PAYMENT_STATUS_LABEL: Record<BookingDto['paymentStatus'], string> = {
  pending: 'Payment pending',
  paid: 'Paid',
  refund_pending: 'Refund pending',
  refunded: 'Refunded',
  failed: 'Payment failed',
}

export interface CreatedBooking {
  booking: BookingDto
  /** the wallet the server will accept payment to */
  payTo: string
  holdMinutes: number
}

export type PaymentVerification = 'verified' | 'pending' | 'already_verified' | 'slot_lost'

export const createBooking = (input: {
  customerName: string
  items: { serviceId: string; qty: number }[]
  slotStart: string
}) => api<CreatedBooking>('/api/bookings', { method: 'POST', body: input })

export const verifyPayment = (id: string, txHash?: string) =>
  api<{ booking: BookingDto; verification: PaymentVerification }>(`/api/bookings/${id}/verify-payment`, {
    method: 'POST',
    body: txHash ? { txHash } : {},
  })

export const cancelBooking = (id: string) => api<{ booking: BookingDto }>(`/api/bookings/${id}/cancel`, { method: 'POST' })

export const markNotificationsRead = () => api('/api/notifications/read', { method: 'POST' })

/** My bookings. Refreshes every few seconds so status changes made by the shop show up. */
export function useMyBookings(enabled: boolean) {
  return useQuery({
    queryKey: ['bookings'],
    queryFn: async () => (await api<{ bookings: BookingDto[] }>('/api/bookings')).bookings,
    enabled,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  })
}

export function useNotifications(enabled: boolean) {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api<{ notifications: NotificationDto[] }>('/api/notifications')).notifications,
    enabled,
    refetchInterval: 10_000,
  })
}

/** Slots that are actually free on an India-time date. */
export function useSlots(date: string) {
  return useQuery({
    queryKey: ['slots', date],
    queryFn: async () => (await api<{ slots: SlotDto[] }>(`/api/slots?date=${date}`)).slots,
    enabled: date.length === 10,
    refetchInterval: 20_000,
  })
}

// ---- shop owner (merchant dashboard) ---------------------------------------------------

export const merchantAction = (id: string, action: 'confirm' | 'decline' | 'cancel' | 'complete', note?: string) =>
  api<{ booking: BookingDto }>(`/api/merchant/bookings/${id}/${action}`, { method: 'POST', body: note ? { note } : {} })

export const recordRefund = (id: string, txHash: string) =>
  api<{ booking?: BookingDto; verification: 'verified' | 'pending'; message?: string }>(`/api/merchant/bookings/${id}/refund`, {
    method: 'POST',
    body: { txHash },
  })

/** Every paid or in-flight booking. The server refuses anyone who is not on the owner allowlist. */
export function useMerchantBookings(enabled: boolean) {
  return useQuery({
    queryKey: ['merchant', 'bookings'],
    queryFn: () => api<{ bookings: BookingDto[]; merchantWallet: string }>('/api/merchant/bookings'),
    enabled,
    refetchInterval: 8_000,
    refetchOnWindowFocus: true,
  })
}
