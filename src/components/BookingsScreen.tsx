/**
 * BookingsScreen: the signed-in customer's bookings, read from the server.
 *
 * - Bookings belong to the wallet that signed in, so they show on every device that
 *   signs in with the same wallet, and never show another customer's records.
 * - Booking status (the shop's decision) and payment status (verified on Arc Testnet)
 *   are shown separately. "Confirmed" appears only after the shop confirmed.
 * - The page re-reads the server every few seconds, so a confirm or decline made by
 *   the shop shows up without reloading.
 */
import { useState } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { AppKitButton } from '@reown/appkit/react'
import { Loader2 } from 'lucide-react'
import { ApiError } from '@/lib/api'
import {
  BOOKING_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  cancelBooking,
  markNotificationsRead,
  useMyBookings,
  useNotifications,
  verifyPayment,
  type BookingDto,
} from '@/lib/bookings'
import { useLang } from '@/lib/langContext'
import { receiptFromBooking } from '@/lib/receipt'
import { useSession } from '@/lib/session'
import { formatIst } from '@/shared/schedule'
import { MerchantScreen } from './MerchantScreen'
import { ReceiptActions } from './ReceiptActions'

const EXPLORER_TX = 'https://explorer.testnet.arc.io/tx/'
const card = { background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' } as const

type Tone = { fg: string; bg: string }
const GREEN: Tone = { fg: '#5aad7a', bg: 'rgba(90,173,122,0.16)' }
const RED: Tone = { fg: '#e06b6b', bg: 'rgba(224,107,107,0.16)' }
const GOLD: Tone = { fg: 'var(--accent)', bg: 'rgba(230,193,104,0.12)' }
const GREY: Tone = { fg: 'var(--muted)', bg: 'rgba(255,255,255,0.05)' }

const bookingTone = (s: BookingDto['bookingStatus']): Tone =>
  s === 'confirmed' || s === 'completed' ? GREEN : s === 'declined' || s === 'cancelled' ? RED : s === 'awaiting_confirmation' ? GOLD : GREY
const paymentTone = (s: BookingDto['paymentStatus']): Tone =>
  s === 'paid' || s === 'refunded' ? GREEN : s === 'failed' ? RED : s === 'refund_pending' ? GOLD : GREY

function Badge({ label, value, tone }: { label: string; value: string; tone: Tone }) {
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <span className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{label}</span>
      <span className="text-[13px] font-bold px-2.5 py-1 rounded-full text-center" style={{ color: tone.fg, background: tone.bg, border: `1px solid ${tone.fg}` }}>
        {value}
      </span>
    </div>
  )
}

function statusNote(b: BookingDto): string | null {
  if (b.bookingStatus === 'awaiting_payment') return 'Your slot is held while you pay. If payment is not verified in time the slot is released.'
  if (b.bookingStatus === 'awaiting_confirmation') return 'Payment is verified. The shop has not confirmed your appointment yet.'
  if (b.paymentStatus === 'refund_pending') return 'The shop owes you a refund of this payment. It stays Refund pending until the refund is verified on Arc Testnet.'
  if (b.paymentStatus === 'refunded') return 'Refund sent and verified on Arc Testnet (test USDC, no real monetary value).'
  if (b.bookingStatus === 'confirmed') return 'The shop confirmed your appointment.'
  return null
}

function BookingCard({ b }: { b: BookingDto }) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState<'check' | 'cancel' | null>(null)
  const receipt = receiptFromBooking(b) // null unless the server verified the payment (Paid)
  const note = statusNote(b)

  const refresh = () => qc.invalidateQueries({ queryKey: ['bookings'] })
  const check = async () => {
    setBusy('check')
    try {
      const r = await verifyPayment(b.id)
      toast[r.verification === 'pending' ? 'info' : 'success'](
        r.verification === 'pending' ? 'Not on Arc Testnet yet. Try again in a moment.' : 'Payment verified.',
      )
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not check the payment.')
    } finally {
      setBusy(null)
      void refresh()
    }
  }
  const cancel = async () => {
    setBusy('cancel')
    try {
      await cancelBooking(b.id)
      toast.success('Slot released.')
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not cancel.')
    } finally {
      setBusy(null)
      void refresh()
    }
  }

  return (
    <li className="rounded-2xl overflow-hidden" style={card}>
      <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--border)' }}>
        <p className="text-[12px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Booking reference</p>
        <p className="mono text-[15px] font-bold break-all" style={{ color: 'var(--ink)' }}>{b.id}</p>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <Badge label="Booking" value={BOOKING_STATUS_LABEL[b.bookingStatus]} tone={bookingTone(b.bookingStatus)} />
          <Badge label="Payment" value={PAYMENT_STATUS_LABEL[b.paymentStatus]} tone={paymentTone(b.paymentStatus)} />
        </div>
      </div>

      <div className="px-4 py-3 flex flex-col gap-2">
        <div className="flex justify-between gap-3">
          <span className="text-[13px]" style={{ color: 'var(--muted)' }}>Appointment</span>
          <span className="text-[13px] font-semibold tabular-nums text-right" style={{ color: 'var(--ink)' }}>{formatIst(b.slotStart)}</span>
        </div>
        <ul className="flex flex-col gap-1 pt-1" role="list">
          {b.items.map(i => (
            <li key={i.serviceId} className="flex justify-between gap-3 text-[15px]">
              <span style={{ color: 'var(--ink-2)' }}>{i.name} × {i.qty}</span>
              <span className="tabular-nums shrink-0" style={{ color: 'var(--ink)' }}>${i.lineUsdc}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between pt-2" style={{ borderTop: '1px solid var(--border)' }}>
          <span className="text-[15px] font-bold" style={{ color: 'var(--ink)' }}>Total</span>
          <span className="display text-[15px] font-bold tabular-nums" style={{ color: 'var(--accent)' }}>${b.totalUsdc} USDC</span>
        </div>

        {note && <p className="text-[13px] leading-relaxed" style={{ color: 'var(--subtle)' }}>{note}</p>}
        {b.decisionNote && <p className="text-[13px]" style={{ color: 'var(--muted)' }}>Shop note: {b.decisionNote}</p>}

        {b.paymentTxHash && (
          <div className="rounded-xl px-3 py-2.5" style={{ background: 'rgba(90,173,122,0.1)', border: '1px solid rgba(90,173,122,0.3)' }}>
            <p className="text-[13px] font-semibold" style={{ color: '#5aad7a' }}>Payment transaction</p>
            <a href={EXPLORER_TX + b.paymentTxHash} target="_blank" rel="noopener noreferrer" className="mono text-[13px] underline break-all inline-block py-1" style={{ color: 'var(--ink-2)' }}>
              {b.paymentTxHash.slice(0, 10)}…{b.paymentTxHash.slice(-8)}
            </a>
            {b.paidAt && <p className="text-[12px]" style={{ color: 'var(--muted)' }}>Verified on Arc Testnet · {formatIst(b.paidAt)}</p>}
            <ReceiptActions receipt={receipt} />
          </div>
        )}

        {b.refund && (
          <div className="rounded-xl px-3 py-2.5" style={{ background: 'rgba(230,193,104,0.08)', border: '1px solid var(--border)' }}>
            <p className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>Refund of ${b.refund.amountUsdc} USDC</p>
            <a href={EXPLORER_TX + b.refund.txHash} target="_blank" rel="noopener noreferrer" className="mono text-[13px] underline break-all inline-block py-1" style={{ color: 'var(--ink-2)' }}>
              {b.refund.txHash.slice(0, 10)}…{b.refund.txHash.slice(-8)}
            </a>
            <p className="text-[12px]" style={{ color: 'var(--muted)' }}>Verified on Arc Testnet · {formatIst(b.refund.at)}</p>
          </div>
        )}

        {b.bookingStatus === 'awaiting_payment' && (
          <div className="flex gap-2 pt-1">
            {b.submittedTxHash && (
              <button onClick={() => void check()} disabled={busy !== null} className="flex-1 rounded-xl text-[14px] font-bold flex items-center justify-center gap-2 disabled:opacity-60" style={{ minHeight: '48px', background: 'var(--surface)', border: '1px solid var(--border-strong)', color: 'var(--ink)' }}>
                {busy === 'check' && <Loader2 className="size-4 animate-spin" />} Check payment
              </button>
            )}
            <button onClick={() => void cancel()} disabled={busy !== null} className="flex-1 rounded-xl text-[14px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60" style={{ minHeight: '48px', background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--muted)' }}>
              {busy === 'cancel' && <Loader2 className="size-4 animate-spin" />} Release slot
            </button>
          </div>
        )}
      </div>
    </li>
  )
}

function CustomerBookings() {
  const { t } = useLang()
  const session = useSession()
  const qc = useQueryClient()
  const bookings = useMyBookings(session.signedIn)
  const notes = useNotifications(session.signedIn)
  const unread = (notes.data ?? []).filter(n => !n.readAt)

  const signIn = async () => {
    try {
      await session.signIn()
    } catch (e) {
      const msg = (e as { shortMessage?: string; message?: string })?.shortMessage ?? (e as Error)?.message ?? 'Sign-in failed.'
      toast.error(/rejected|denied/i.test(msg) ? 'Sign-in was cancelled in your wallet.' : msg)
    }
  }

  return (
    <div className="flex flex-col app-container app-narrow px-4 pt-6 pb-28 gap-4">
      <div className="flex items-center justify-between">
        <h2 className="display font-bold text-xl" style={{ color: 'var(--ink)' }}>{t('nav.bookings')}</h2>
        {session.signedIn && (
          <button
            onClick={() => void qc.invalidateQueries({ queryKey: ['bookings'] })}
            className="rounded-xl px-3 text-[13px] font-semibold"
            style={{ minHeight: '44px', ...card, color: 'var(--muted)' }}
            aria-label="Refresh bookings"
          >
            ↻
          </button>
        )}
      </div>

      <p className="text-[13px] leading-relaxed" style={{ color: 'var(--subtle)' }}>
        Your bookings are saved securely on the server and linked to your wallet. Sign in with the same wallet on any device to see them.
      </p>

      {!session.isConnected ? (
        <div className="rounded-2xl px-4 py-8 flex flex-col items-center gap-4 text-center" style={card}>
          <p className="text-[15px]" style={{ color: 'var(--muted)' }}>{t('bk.connect')}</p>
          <AppKitButton label="Connect Wallet" balance="hide" />
        </div>
      ) : !session.signedIn ? (
        <div className="rounded-2xl px-4 py-8 flex flex-col items-center gap-3 text-center" style={card}>
          <p className="text-[15px]" style={{ color: 'var(--ink)' }}>{t('profile.stWallet')}: {t('profile.stConnected')} · {t('profile.stAccount')}: {t('profile.stNotSignedIn')}</p>
          <p className="text-[13px] max-w-[40ch] leading-relaxed" style={{ color: 'var(--muted)' }}>{t('profile.signInWhy')}</p>
          {session.serviceError && (
            <div role="alert" className="rounded-xl px-3 py-2 text-left max-w-[40ch]" style={{ background: 'rgba(224,107,107,0.1)', border: '1px solid rgba(224,107,107,0.35)' }}>
              <p className="text-[13px] font-bold" style={{ color: 'var(--danger)' }}>{t('profile.serviceDown')}</p>
              <p className="text-[12px]" style={{ color: 'var(--ink-2)' }}>{session.serviceError}</p>
            </div>
          )}
          <button
            onClick={() => void signIn()}
            disabled={session.signingIn || session.loading}
            className="rounded-2xl px-6 text-[15px] font-bold flex items-center gap-2 disabled:opacity-60"
            style={{ minHeight: '48px', background: 'var(--platinum-gradient)', color: '#06130E', boxShadow: 'var(--shadow-raised-gold)' }}
          >
            {session.signingIn && <Loader2 className="size-4 animate-spin" />} {t('profile.signInWallet')}
          </button>
        </div>
      ) : (
        <>
          {unread.length > 0 && (
            <div className="rounded-2xl px-4 py-3 flex flex-col gap-2" style={{ ...card, border: '1px solid var(--border-strong)' }}>
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>Updates</p>
                <button
                  onClick={() => void markNotificationsRead().then(() => qc.invalidateQueries({ queryKey: ['notifications'] }))}
                  className="text-[13px] font-semibold px-2"
                  style={{ color: 'var(--muted)', minHeight: '32px' }}
                >
                  Mark read
                </button>
              </div>
              {unread.slice(0, 4).map(n => (
                <p key={n.id} className="text-[14px] leading-snug" style={{ color: 'var(--ink)' }}>{n.message}</p>
              ))}
            </div>
          )}

          {bookings.isLoading ? (
            <p className="text-[14px] flex items-center gap-2" style={{ color: 'var(--muted)' }}><Loader2 className="size-4 animate-spin" /> Loading your bookings…</p>
          ) : bookings.isError ? (
            <div className="rounded-2xl px-4 py-6 text-center" style={card}>
              <p className="text-[14px] font-bold" style={{ color: 'var(--danger)' }}>Could not load your bookings.</p>
              <p className="text-[13px] mt-1" style={{ color: 'var(--ink-2)' }}>{(bookings.error).message}</p>
            </div>
          ) : (bookings.data ?? []).length === 0 ? (
            <div className="rounded-2xl px-4 py-8 text-center" style={card}>
              <p className="text-[15px]" style={{ color: 'var(--muted)' }}>{t('bk.empty')}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3" role="list">
              {(bookings.data ?? []).map(b => <BookingCard key={b.id} b={b} />)}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/**
 * Bookings tab. For the shop owner (signed in, and allowed by the SERVER's owner list)
 * it shows every customer's bookings through the merchant dashboard. For everyone else
 * it shows only that wallet's own bookings. The data itself is filtered by the server:
 * a customer wallet cannot fetch other customers' bookings even by calling the API directly.
 */
export function BookingsScreen() {
  const session = useSession()
  if (session.signedIn && session.isMerchant) return <MerchantScreen embedded />
  return <CustomerBookings />
}
