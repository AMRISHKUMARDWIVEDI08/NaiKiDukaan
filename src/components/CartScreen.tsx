/**
 * CartScreen — multi-service USDC cart and checkout trigger.
 *
 * Safety rules:
 * - Only USDC-eligible services can be in the cart.
 * - INR items are never mixed into the USDC total.
 * - Total is computed in integer base units (bigint) to avoid float precision issues.
 * - No promo code, deposit, tip, or loyalty point in this phase.
 * - Pay button triggers PaymentSheet for the combined total.
 */
import { useLang } from '@/lib/langContext'
import { useState } from 'react'
import { toast } from 'sonner'
import { useAppKit } from '@reown/appkit/react'
import { Loader2 } from 'lucide-react'
import type { CartItem } from '@/types'
import type { BookingFormData } from '@/types'
import { ApiError } from '@/lib/api'
import { createBooking, useSlots, type CreatedBooking } from '@/lib/bookings'
import { useSession } from '@/lib/session'
import { useProfile } from '@/lib/profile'
import { SCHEDULE, addIstDays, istToday } from '@/shared/schedule'

interface Props {
  items: CartItem[]
  onUpdateQty: (id: string, delta: number) => void
  onClearCart: () => void
  onBack: () => void
  /** called once the server holds the slot; payment comes next */
  onCheckout: (created: CreatedBooking, form: BookingFormData) => void
}

export function CartScreen({ items, onUpdateQty, onClearCart, onBack, onCheckout }: Props) {
  const { t, svcName } = useLang()
  // The name starts from the saved profile; typing here only changes this booking.
  const [typedName, setTypedName]             = useState<string | null>(null)
  const [appointmentDate, setAppointmentDate] = useState('')
  const [appointmentTime, setAppointmentTime] = useState('')
  const [slotStart, setSlotStart]             = useState('')
  const [formTouched, setFormTouched]         = useState(false)
  const [busy, setBusy]                       = useState(false)
  const { open: openWallet } = useAppKit()
  const session = useSession()
  const profile = useProfile(session.signedIn)
  const profileName = profile.data?.displayName ?? ''
  const customerName = typedName ?? profileName
  const setCustomerName = (v: string) => setTypedName(v)
  const slots = useSlots(appointmentDate)

  const nameValid = customerName.trim().length >= 2
  const dateValid = appointmentDate.length === 10
  const timeValid = appointmentTime.length === 5 && slotStart.length > 0
  const formValid = nameValid && dateValid && timeValid

  // Appointment dates are India time (IST): today in IST, up to maxDaysAhead days ahead
  const [today] = useState(() => istToday())
  const lastDay = addIstDays(today, SCHEDULE.maxDaysAhead)

  const startCheckout = async () => {
    setFormTouched(true)
    if (!formValid || busy) return
    if (!session.isConnected) {
      toast.info('Connect your wallet to book and pay.')
      void openWallet()
      return
    }
    setBusy(true)
    try {
      if (!session.signedIn) await session.signIn()
      const created = await createBooking({
        customerName: customerName.trim(),
        items: items.map(i => ({ serviceId: i.service.id, qty: i.qty })),
        slotStart,
      })
      onCheckout(created, { customerName: customerName.trim(), appointmentDate, appointmentTime })
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : (e as { shortMessage?: string; message?: string })?.shortMessage ?? 'Could not start your booking.'
      toast.error(/rejected|denied/i.test(msg) ? 'Sign-in was cancelled in your wallet.' : msg)
      if (e instanceof ApiError && e.status === 409) {
        setSlotStart('')
        setAppointmentTime('')
        void slots.refetch()
      }
    } finally {
      setBusy(false)
    }
  }
  // Sum prices as integers (cents × 100) to avoid float drift
  const totalCents = items.reduce((acc, item) => {
    return acc + Math.round(parseFloat(item.service.price) * 100) * item.qty
  }, 0)
  const totalUsdc = (totalCents / 100).toFixed(2)
  const isEmpty = items.length === 0

  return (
    <div className="flex flex-col min-h-screen app-container app-narrow">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center justify-center rounded-xl"
            style={{ width: '44px', height: '44px', background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
            aria-label="Back"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M11 4L6 9l5 5" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <h2 className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>{t('nav.cart')}</h2>
        </div>
        {!isEmpty && (
          <button
            onClick={onClearCart}
            className="flex items-center justify-center rounded-xl"
            style={{ width: '44px', height: '44px', background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
            aria-label="Clear cart"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 4h10M6 4V3h4v1M5 4l.5 9M11 4l-.5 9M8 4v9" stroke="var(--muted)" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </button>
        )}
      </div>

      {isEmpty ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 px-8">
          <div
            className="w-20 h-20 rounded-full flex items-center justify-center"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
          >
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M8 8h2l3 12h10l3-10H11" stroke="var(--muted)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="14" cy="23" r="1.5" fill="var(--muted)"/>
              <circle cx="20" cy="23" r="1.5" fill="var(--muted)"/>
            </svg>
          </div>
          <p className="text-[15px] text-center" style={{ color: 'var(--muted)' }}>
            Your cart is empty. Browse services and add your favourites.
          </p>
          <button
            onClick={onBack}
            className="px-6 py-3 rounded-2xl text-[15px] font-semibold"
            style={{ background: 'var(--platinum-gradient)', color: '#06130E', boxShadow: 'var(--shadow-raised-gold)' }}
          >
            Browse Services
          </button>
        </div>
      ) : (
        <>
          {/* Cart items */}
          <div className="px-4 flex flex-col gap-3 flex-1">
            {items.map(item => (
              <div
                key={item.service.id}
                className="flex items-center gap-3 p-4 rounded-2xl"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
              >
                {/* Thumbnail */}
                <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0"
                  style={{ background: 'linear-gradient(135deg,#143A2D,#06130E)' }}>
                  <img src={item.service.image} alt={svcName(item.service)} loading="lazy"
                    className="w-full h-full object-cover"
                    onError={e => { (e.currentTarget).style.opacity = '0' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[15px]" style={{ color: 'var(--ink)' }}>{svcName(item.service)}</p>
                  {item.service.duration && <p className="text-[13px]" style={{ color: 'var(--muted)' }}>{item.service.duration}</p>}
                  <p className="display font-bold text-[15px] mt-0.5" style={{ color: 'var(--accent)' }}>
                    ${item.service.price} <span className="text-[13px] font-normal" style={{ color: 'var(--subtle)' }}>USDC</span>
                  </p>
                </div>
                {/* Qty controls */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onUpdateQty(item.service.id, -1)}
                    className="flex items-center justify-center rounded-lg"
                    style={{ width: '32px', height: '32px', background: 'var(--surface-strong)', border: '1px solid var(--border)' }}
                    aria-label={`Remove one ${item.service.name}`}
                  >
                    <span style={{ color: 'var(--ink)', fontSize: '18px', lineHeight: 1 }}>−</span>
                  </button>
                  <span className="tabular-nums text-[15px] font-semibold w-4 text-center" style={{ color: 'var(--ink)' }}>
                    {item.qty}
                  </span>
                  <button
                    onClick={() => onUpdateQty(item.service.id, 1)}
                    className="flex items-center justify-center rounded-lg"
                    style={{ width: '32px', height: '32px', background: 'var(--surface-strong)', border: '1px solid var(--border)' }}
                    aria-label={`Add one ${item.service.name}`}
                  >
                    <span style={{ color: 'var(--ink)', fontSize: '18px', lineHeight: 1 }}>+</span>
                  </button>
                </div>
              </div>
            ))}

            {/* Order summary */}
            <div
              className="rounded-2xl p-4 mt-2"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
            >
              <div className="flex justify-between mb-2">
                <span className="text-[15px]" style={{ color: 'var(--muted)' }}>{t('cart.subtotal')}</span>
                <span className="text-[15px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>${totalUsdc} USDC</span>
              </div>
              <div className="flex justify-between mb-3">
                <span className="text-[15px]" style={{ color: 'var(--muted)' }}>{t('cart.tax')}</span>
                <span className="text-[15px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>$0.00 USDC</span>
              </div>
              <div className="h-px w-full mb-3" style={{ background: 'var(--border)' }} />
              <div className="flex justify-between">
                <span className="font-bold text-[15px]" style={{ color: 'var(--ink)' }}>{t('cart.total')}</span>
                <span className="display font-bold text-lg tabular-nums" style={{ color: 'var(--accent)' }}>${totalUsdc} USDC</span>
              </div>
            </div>

            {/* Payment method info */}
            <div
              className="rounded-2xl p-4"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(230,193,104,0.15)' }}>
                  <span style={{ fontSize: '14px' }}>💲</span>
                </div>
                <p className="font-semibold text-[15px]" style={{ color: 'var(--ink)' }}>{t('cart.payArc')}</p>
              </div>
              <p className="text-[13px] mb-3" style={{ color: 'var(--muted)' }}>
                Pay securely using Arc Network USDC
              </p>
              <div className="flex flex-col gap-1.5">
                {['Fast & low cost payment','Secure on-chain transaction','No extra fees','Instant confirmation'].map(feat => (
                  <div key={feat} className="flex items-center gap-2">
                    <div className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: 'rgba(90,173,122,0.2)' }}>
                      <svg width="7" height="7" viewBox="0 0 8 8" fill="none">
                        <path d="M1.5 4L3.5 6L6.5 2" stroke="#5aad7a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                    <span className="text-[13px]" style={{ color: 'var(--muted)' }}>{feat}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Booking form */}
          <div
            className="rounded-2xl p-4"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
          >
            <p className="text-[13px] font-bold uppercase tracking-widest mb-3" style={{ color: 'var(--muted)', letterSpacing: '0.1em' }}>
              Appointment Details
            </p>
            <p className="text-[13px] mb-4 leading-relaxed" style={{ color: 'var(--subtle)' }}>
              Times are India time (IST). Your slot is held for {SCHEDULE.holdMinutes} minutes while you pay. After payment the shop confirms your appointment.
            </p>

            {/* Name */}
            <div className="mb-3">
              <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--muted)' }}>
                Your Name *
              </label>
              <input
                type="text"
                placeholder={t('cart.namePh')}
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                onBlur={() => setFormTouched(true)}
                maxLength={60}
                className="w-full rounded-xl px-4 py-3 text-[15px] outline-none transition-all"
                style={{
                  background: 'linear-gradient(180deg, #0A2018 0%, #0E2A20 100%)',
                  boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.55), 0 1px 0 rgba(255,238,176,0.18)',
                  border: `1.5px solid ${formTouched && !nameValid ? 'rgba(224,107,107,0.6)' : 'rgba(230,193,104,0.55)'}`,
                  color: 'var(--ink)',
                  minHeight: '44px',
                }}
              />
              {profileName && customerName.trim() === profileName && (
                <p className="text-[12px] mt-1" style={{ color: 'var(--subtle)' }}>{t('profile.fromProfile')}</p>
              )}
              {formTouched && !nameValid && (
                <p className="text-[13px] mt-1" style={{ color: 'var(--danger)' }}>Please enter your name (min. 2 characters)</p>
              )}
            </div>

            {/* Date */}
            <div className="mb-3">
              <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--muted)' }}>
                Preferred Date *
              </label>
              <input
                type="date"
                value={appointmentDate}
                min={today}
                max={lastDay}
                onChange={e => { setAppointmentDate(e.target.value); setAppointmentTime(''); setSlotStart('') }}
                onBlur={() => setFormTouched(true)}
                className="w-full rounded-xl px-4 py-3 text-[15px] outline-none transition-all"
                style={{
                  background: 'linear-gradient(180deg, #0A2018 0%, #0E2A20 100%)',
                  boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.55), 0 1px 0 rgba(255,238,176,0.18)',
                  border: `1.5px solid ${formTouched && !dateValid ? 'rgba(224,107,107,0.6)' : 'rgba(230,193,104,0.55)'}`,
                  color: 'var(--ink)',
                  minHeight: '44px',
                  colorScheme: 'dark',
                }}
              />
            </div>

            {/* Available slots (India time) */}
            <div>
              <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--muted)' }}>
                Available time (IST) *
              </label>
              {!dateValid ? (
                <p className="text-[13px]" style={{ color: 'var(--subtle)' }}>Pick a date to see free slots.</p>
              ) : slots.isLoading ? (
                <p className="text-[13px] flex items-center gap-2" style={{ color: 'var(--muted)' }}>
                  <Loader2 className="size-4 animate-spin" /> Checking availability…
                </p>
              ) : slots.isError ? (
                <p className="text-[13px]" style={{ color: 'var(--danger)' }}>Could not load slots. The booking service may be offline.</p>
              ) : (slots.data ?? []).length === 0 ? (
                <p className="text-[13px]" style={{ color: 'var(--muted)' }}>No free slots on this date. Try another day.</p>
              ) : (
                <div className="grid grid-cols-3 min-[400px]:grid-cols-4 gap-2" role="radiogroup" aria-label="Available times">
                  {(slots.data ?? []).map(sl => {
                    const on = sl.start === slotStart
                    return (
                      <button
                        key={sl.start}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => { setSlotStart(sl.start); setAppointmentTime(sl.time) }}
                        className="rounded-xl text-[14px] font-semibold tabular-nums"
                        style={{
                          minHeight: '44px',
                          background: on ? 'var(--platinum-gradient)' : 'var(--surface)',
                          color: on ? '#06130E' : 'var(--ink)',
                          border: on ? '1px solid transparent' : `1px solid ${formTouched && !timeValid ? 'rgba(224,107,107,0.6)' : 'var(--border)'}`,
                        }}
                      >
                        {sl.time}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Pay CTA — inline at bottom of scroll, pb-24 gives TabBar clearance */}
          <div className="px-0 pt-2 pb-24">
            <button
              onClick={() => void startCheckout()}
              disabled={busy || (formTouched && !formValid)}
              className="w-full py-4 rounded-2xl font-bold text-[15px] flex items-center justify-between px-5 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                background: 'linear-gradient(135deg,#0E2A20 0%,#143A2D 100%)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink)',
                minHeight: '56px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
              }}
            >
              <span className="flex items-center gap-2">
                {busy && <Loader2 className="size-4 animate-spin" />}
                {busy ? 'Holding your slot…' : session.isConnected && !session.signedIn ? 'Sign in & book' : t('cart.connectPay')}
              </span>
              <span className="display font-bold" style={{ color: 'var(--accent)' }}>
                ${totalUsdc} USDC →
              </span>
            </button>
            {formTouched && !formValid && (
              <p className="text-[13px] text-center mt-2" style={{ color: 'var(--danger)' }}>
                Please complete all appointment fields above.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
