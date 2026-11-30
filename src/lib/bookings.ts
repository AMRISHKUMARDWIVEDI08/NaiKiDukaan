/**
 * bookings.ts — localStorage-based booking persistence.
 *
 * ⚠ IMPORTANT LIMITATIONS (by design — Option A, no backend):
 * - Data is stored per-device in localStorage. Clearing the browser or using a
 *   different device loses all records.
 * - There is NO server-side storage, NO user authentication, and NO data isolation
 *   between different wallet addresses on the same device.
 * - Customer A and Customer B using the same device can see each other's bookings.
 * - This is suitable for single-user testing ONLY.
 * - Phase B (Supabase + SIWE) is required for multi-customer privacy and persistence.
 *
 * Booking status lifecycle:
 *   pending → paid (after Transfer log verified) | failed (on-chain failure)
 */

import type { CartItem } from '@/types'

export type BookingStatus = 'pending' | 'paid' | 'failed'

export interface Booking {
  /** Unique reference, e.g. "BK-17301234-AB3F" */
  id: string
  /** Customer name entered at checkout */
  customerName: string
  /** Preferred appointment date string, e.g. "2026-10-28" */
  appointmentDate: string
  /** Preferred appointment time string, e.g. "14:30" */
  appointmentTime: string
  /** ISO timestamp when booking was created */
  createdAt: string
  /** Snapshot of services at booking time */
  items: CartItem[]
  /** Total USDC as a decimal string, e.g. "45.00" */
  totalUsdc: string
  /** Connected wallet address at time of booking */
  walletAddress: string
  status: BookingStatus
  /** On-chain tx hash — set after wallet submission */
  txHash?: string
  /** Arc Explorer URL for the tx */
  txUrl?: string
  /** ISO timestamp of payment confirmation */
  paidAt?: string
}

const STORAGE_KEY = 'unisexhub_bookings_v1'

function load(): Booking[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    return JSON.parse(raw) as Booking[]
  } catch {
    return []
  }
}

function save(bookings: Booking[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings))
  } catch {
    // localStorage may be unavailable in some sandboxed contexts — fail silently
  }
}

export function generateBookingId(): string {
  const ts = Date.now().toString(36).toUpperCase()
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `BK-${ts}-${rand}`
}

export function createBooking(data: Omit<Booking, 'id' | 'createdAt' | 'status'>): Booking {
  const booking: Booking = {
    ...data,
    id: generateBookingId(),
    createdAt: new Date().toISOString(),
    status: 'pending',
  }
  const all = load()
  all.unshift(booking)          // newest first
  save(all)
  return booking
}

export function updateBooking(id: string, patch: Partial<Booking>): void {
  const all = load()
  const idx = all.findIndex(b => b.id === id)
  if (idx === -1) return
  all[idx] = { ...all[idx], ...patch }
  save(all)
}

export function getBookings(): Booking[] {
  return load()
}

export function getBookingById(id: string): Booking | undefined {
  return load().find(b => b.id === id)
}

/** Returns bookings for a specific wallet address (device-local only — not secure). */
export function getBookingsByWallet(address: string): Booking[] {
  return load().filter(b => b.walletAddress.toLowerCase() === address.toLowerCase())
}

export function clearAllBookings(): void {
  localStorage.removeItem(STORAGE_KEY)
}
