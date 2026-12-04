/**
 * MerchantScreen: the shop owner's dashboard.
 *
 * Access is enforced on the SERVER: it only returns data and accepts actions for a
 * wallet on its owner allowlist, after that wallet signed in with a verified signature.
 * This screen merely reflects that: a non-owner sees a locked message and no data.
 */
import { useState } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { Copy, Loader2 } from 'lucide-react'
import { ApiError } from '@/lib/api'
import {
  BOOKING_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  merchantAction,
  useMerchantBookings,
  type BookingDto,
} from '@/lib/bookings'
import { customerPhotoSrc } from '@/lib/profile'
import { NAME_FALLBACK } from '@/lib/receipt'
import { useSession } from '@/lib/session'
import { formatIst } from '@/shared/schedule'
import { Avatar } from './Avatar'
import { MerchantFeedback } from './MerchantFeedback'
import { MerchantRefund } from './MerchantRefund'

const EXPLORER_TX = 'https://explorer.testnet.arc.io/tx/'
const card = { background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' } as const

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-[13px]">
      <span className="shrink-0" style={{ color: 'var(--muted)' }}>{k}</span>
      <span className="text-right min-w-0 break-words" style={{ color: 'var(--ink)' }}>{children}</span>
    </div>
  )
}

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    if (!ok) throw new Error('copy failed')
  }
}

/** Customer identity block: photo or initials, the name they gave, and their verified wallet. */
function CustomerBlock({ b }: { b: BookingDto }) {
  const verified = b.paymentStatus !== 'pending' && b.paymentStatus !== 'failed' && Boolean(b.payerWallet)
  const wallet = b.payerWallet ?? b.customerWallet
  const photo = b.customerPhotoVersion !== null ? customerPhotoSrc(b.customerWallet, b.customerPhotoVersion) : null
  return (
    <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: 'rgba(6,19,14,0.5)', border: '1px solid var(--border)' }}>
      <div className="flex items-center gap-3">
        <Avatar name={b.customerName.trim() || null} src={photo} size={56} />
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Customer</p>
          <p className="display text-[17px] font-bold break-words" style={{ color: 'var(--ink)' }}>{b.customerName.trim() || NAME_FALLBACK}</p>
          <p className="text-[11px]" style={{ color: 'var(--subtle)' }}>Name given for this booking</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{verified ? 'Payer wallet (verified)' : 'Wallet (signed in)'}</p>
          <p className="mono text-[14px] font-semibold" style={{ color: 'var(--ink)' }} title={wallet}>{short(wallet)}</p>
        </div>
        <button
          onClick={() => void copyText(wallet).then(() => toast.success('Wallet address copied'), () => toast.error('Could not copy. Select the address below.'))}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold"
          style={{ minHeight: '44px', background: 'var(--surface)', border: '1px solid var(--border-strong)', color: 'var(--ink)' }}
          aria-label="Copy full wallet address"
        >
          <Copy className="size-4" /> Copy
        </button>
      </div>
      <p className="mono text-[11px] break-all select-all" style={{ color: 'var(--subtle)' }}>{wallet}</p>
      <p className="text-[12px] leading-relaxed" style={{ color: 'var(--subtle)' }}>
        The name and photo are provided by the customer and are not identity-verified.{' '}
        {verified ? 'The wallet is verified as the sender of the payment on Arc Testnet.' : 'The payment is not verified yet.'}
      </p>
    </div>
  )
}

function Details({ b }: { b: BookingDto }) {
  return (
    <div className="flex flex-col gap-1.5">
      <CustomerBlock b={b} />
      <Row k="Appointment (IST)"><span className="font-semibold tabular-nums">{formatIst(b.slotStart)}</span></Row>
      <Row k="Services">
        {b.items.map(i => <span key={i.serviceId} className="block">{i.name} × {i.qty}</span>)}
      </Row>
      <Row k="Amount"><span className="font-bold tabular-nums" style={{ color: 'var(--accent)' }}>{b.totalUsdc} USDC</span></Row>
      <Row k="Booking">{BOOKING_STATUS_LABEL[b.bookingStatus]}</Row>
      <Row k="Payment">{PAYMENT_STATUS_LABEL[b.paymentStatus]}</Row>
      {b.paymentTxHash && (
        <div className="text-[13px]">
          <span style={{ color: 'var(--muted)' }}>Verified transaction hash</span>
          <a href={EXPLORER_TX + b.paymentTxHash} target="_blank" rel="noopener noreferrer" className="mono break-all underline block py-0.5" style={{ color: 'var(--accent)' }}>
            {b.paymentTxHash}
          </a>
        </div>
      )}
      <p className="mono text-[11px]" style={{ color: 'var(--subtle)' }}>{b.id}</p>
    </div>
  )
}

/** Latest of the timestamps the server recorded for a booking (no separate "updated" field). */
function lastUpdate(b: BookingDto): string {
  return [b.createdAt, b.paidAt, b.decidedAt, b.refund?.recordedAt].filter((x): x is string => Boolean(x)).sort().pop()!
}

/** One compact line per booking: latest status plus every recorded timestamp. */
function HistoryRow({ b }: { b: BookingDto }) {
  const stamps: [string, string | null | undefined][] = [
    ['Requested', b.createdAt],
    ['Paid', b.paidAt],
    ['Shop decision', b.decidedAt],
    ['Refund recorded', b.refund?.recordedAt],
  ]
  return (
    <div className="rounded-2xl p-3 flex flex-col gap-1.5" style={card}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="display text-[15px] font-bold break-words" style={{ color: 'var(--ink)' }}>{b.customerName.trim() || NAME_FALLBACK}</p>
          <p className="text-[12px] tabular-nums" style={{ color: 'var(--muted)' }}>{formatIst(b.slotStart)} · {b.totalUsdc} USDC</p>
        </div>
        <span className="mono text-[11px] shrink-0" style={{ color: 'var(--subtle)' }}>{b.id}</span>
      </div>
      <p className="text-[12px]" style={{ color: 'var(--ink-2)' }}>
        Booking: <b>{BOOKING_STATUS_LABEL[b.bookingStatus]}</b> · Payment: <b>{PAYMENT_STATUS_LABEL[b.paymentStatus]}</b>
      </p>
      <p className="text-[11px] tabular-nums leading-relaxed" style={{ color: 'var(--subtle)' }}>
        {stamps.filter(([, v]) => v).map(([k, v]) => `${k} ${formatIst(v!)}`).join(' · ')}
        {` · Last update ${formatIst(lastUpdate(b))}`}
      </p>
      {b.cancelReason && <p className="text-[11px]" style={{ color: 'var(--subtle)' }}>Reason: {b.cancelReason}</p>}
      {b.refund && (
        <a href={EXPLORER_TX + b.refund.txHash} target="_blank" rel="noopener noreferrer" className="mono text-[11px] break-all underline" style={{ color: '#5aad7a' }}>
          Refund {b.refund.amountUsdc} USDC verified: {b.refund.txHash}
        </a>
      )}
    </div>
  )
}

function CountTile({ label, n, accent }: { label: string; n: number; accent?: boolean }) {
  return (
    <div className="rounded-xl px-2 py-2.5 text-center" style={{ ...card, border: accent && n > 0 ? '1px solid var(--border-strong)' : card.border }}>
      <p className="display tabular-nums text-[22px] font-bold leading-none" style={{ color: accent && n > 0 ? 'var(--accent)' : 'var(--ink)' }}>{n}</p>
      <p className="text-[11px] mt-1 leading-tight" style={{ color: 'var(--muted)' }}>{label}</p>
    </div>
  )
}

export function MerchantScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const session = useSession()
  const qc = useQueryClient()
  const data = useMerchantBookings(session.isMerchant)
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = () => qc.invalidateQueries({ queryKey: ['merchant', 'bookings'] })

  const act = async (b: BookingDto, action: 'confirm' | 'decline' | 'cancel' | 'complete') => {
    if (action === 'decline' && !window.confirm('Decline this booking? The slot is released and the payment becomes Refund pending.')) return
    if (action === 'cancel' && !window.confirm('Cancel this confirmed booking? The slot is released and the payment becomes Refund pending.')) return
    setBusy(`${b.id}:${action}`)
    try {
      await merchantAction(b.id, action)
      toast.success(action === 'confirm' ? 'Booking confirmed. The customer is notified.' : action === 'complete' ? 'Marked completed.' : 'Done. The customer is notified.')
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Action failed.')
    } finally {
      setBusy(null)
      void refresh()
    }
  }

  if (!session.signedIn || !session.isMerchant) {
    return (
      <div className="flex flex-col app-container app-narrow px-4 pt-6 pb-28 gap-4">
        <h2 className="display font-bold text-xl" style={{ color: 'var(--ink)' }}>Merchant dashboard</h2>
        <div className="rounded-2xl px-4 py-8 text-center flex flex-col gap-3 items-center" style={card}>
          <p className="text-[15px]" style={{ color: 'var(--ink)' }}>
            {!session.isConnected ? 'Connect the shop wallet to continue.' : session.signedIn ? 'This wallet is not the shop owner.' : 'Sign in with the shop wallet.'}
          </p>
          <p className="text-[13px] max-w-[36ch]" style={{ color: 'var(--muted)' }}>
            Only the shop owner wallet configured on the server can see customers, payments and refunds. The server checks this on every request.
          </p>
          {session.isConnected && !session.signedIn && (
            <button
              onClick={() => void session.signIn().catch(e => toast.error((e as Error)?.message ?? 'Sign-in failed.'))}
              disabled={session.signingIn}
              className="rounded-2xl px-6 text-[15px] font-bold disabled:opacity-60"
              style={{ minHeight: '48px', background: 'var(--platinum-gradient)', color: '#06130E' }}
            >
              {session.signingIn ? 'Waiting for wallet…' : 'Sign in with wallet'}
            </button>
          )}
        </div>
      </div>
    )
  }

  const all = data.data?.bookings ?? []
  const shopWallet = data.data?.merchantWallet ?? ''
  const pending = all.filter(b => b.bookingStatus === 'awaiting_confirmation' && b.paymentStatus === 'paid').sort((a, b) => (a.paidAt ?? '').localeCompare(b.paidAt ?? ''))
  const confirmed = all.filter(b => b.bookingStatus === 'confirmed').sort((a, b) => a.slotStart.localeCompare(b.slotStart))
  const declinedCancelled = all.filter(b => b.bookingStatus === 'declined' || b.bookingStatus === 'cancelled')
  const refundsPending = all.filter(b => b.paymentStatus === 'refund_pending')
  const refunded = all.filter(b => b.paymentStatus === 'refunded')
  const history = [...all].sort((a, b) => lastUpdate(b).localeCompare(lastUpdate(a)))

  const Btn = ({ b, action, label, primary }: { b: BookingDto; action: 'confirm' | 'decline' | 'cancel' | 'complete'; label: string; primary?: boolean }) => (
    <button
      onClick={() => void act(b, action)}
      disabled={busy !== null}
      className="flex-1 rounded-xl text-[14px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
      style={{
        minHeight: '48px',
        background: primary ? 'var(--platinum-gradient)' : 'var(--surface)',
        color: primary ? '#06130E' : 'var(--ink)',
        border: primary ? '1px solid transparent' : '1px solid var(--border-strong)',
      }}
    >
      {busy === `${b.id}:${action}` && <Loader2 className="size-4 animate-spin" />} {label}
    </button>
  )

  return (
    <div className="flex flex-col app-container app-narrow px-4 pt-6 pb-28 gap-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="display font-bold text-xl" style={{ color: 'var(--ink)' }}>{embedded ? 'Shop bookings' : 'Merchant dashboard'}</h2>
          {embedded && <p className="text-[12px]" style={{ color: 'var(--muted)' }}>Owner view: all customers. Signed in as the shop owner.</p>}
        </div>
        <button onClick={() => void refresh()} className="rounded-xl px-3 text-[13px] font-semibold" style={{ minHeight: '44px', ...card, color: 'var(--muted)' }} aria-label="Refresh">↻</button>
      </div>

      {data.isLoading && <p className="text-[14px] flex items-center gap-2" style={{ color: 'var(--muted)' }}><Loader2 className="size-4 animate-spin" /> Loading…</p>}
      {data.isError && <p className="text-[14px]" style={{ color: 'var(--danger)' }}>Could not load bookings. {(data.error)?.message}</p>}

      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Booking counts">
        <CountTile label="Pending" n={pending.length} accent />
        <CountTile label="Confirmed" n={confirmed.length} />
        <CountTile label="Declined / cancelled" n={declinedCancelled.length} />
        <CountTile label="Refunds pending" n={refundsPending.length} accent />
        <CountTile label="Refunded" n={refunded.length} />
      </div>

      <section aria-labelledby="pending-h" className="rounded-2xl p-4 flex flex-col gap-3" style={{ ...card, border: '2px solid var(--border-strong)' }}>
        <div className="flex items-center justify-between">
          <h3 id="pending-h" className="display font-bold text-lg" style={{ color: 'var(--accent)' }}>Pending confirmation</h3>
          <span className="tabular-nums text-[15px] font-bold px-3 py-0.5 rounded-full" style={{ background: 'rgba(230,193,104,0.15)', color: 'var(--accent)' }}>{pending.length}</span>
        </div>
        <p className="text-[13px]" style={{ color: 'var(--muted)' }}>Payment is verified on Arc Testnet. These customers wait for your decision.</p>
        {pending.length === 0 && !data.isLoading && <p className="text-[14px]" style={{ color: 'var(--subtle)' }}>Nothing waiting. New paid bookings appear here.</p>}
        {pending.map(b => (
          <div key={b.id} className="rounded-xl p-3 flex flex-col gap-3" style={{ background: 'rgba(14,42,32,0.55)', border: '1px solid var(--border)' }}>
            <Details b={b} />
            <div className="flex gap-2">
              <Btn b={b} action="confirm" label="Confirm booking" primary />
              <Btn b={b} action="decline" label="Decline booking" />
            </div>
          </div>
        ))}
      </section>

      <section aria-labelledby="conf-h" className="flex flex-col gap-3">
        <h3 id="conf-h" className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>Confirmed ({confirmed.length})</h3>
        {confirmed.length === 0 && <p className="text-[14px]" style={{ color: 'var(--subtle)' }}>None yet.</p>}
        {confirmed.map(b => (
          <div key={b.id} className="rounded-2xl p-4 flex flex-col gap-3" style={card}>
            <Details b={b} />
            <div className="flex gap-2">
              {new Date(b.slotStart).getTime() <= data.dataUpdatedAt && <Btn b={b} action="complete" label="Mark completed" primary />}
              <Btn b={b} action="cancel" label="Cancel and refund" />
            </div>
          </div>
        ))}
      </section>

      <section aria-labelledby="dc-h" className="flex flex-col gap-3">
        <h3 id="dc-h" className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>Declined / cancelled ({declinedCancelled.length})</h3>
        {declinedCancelled.length === 0 && <p className="text-[14px]" style={{ color: 'var(--subtle)' }}>None.</p>}
        {declinedCancelled.map(b => <HistoryRow key={b.id} b={b} />)}
      </section>

      <section aria-labelledby="refund-h" className="flex flex-col gap-3">
        <h3 id="refund-h" className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>Refunds pending ({refundsPending.length})</h3>
        <p className="text-[12px]" style={{ color: 'var(--subtle)' }}>A refund stays pending until its Arc Testnet transaction is verified. Test USDC has no real monetary value.</p>
        {refundsPending.length === 0 && <p className="text-[14px]" style={{ color: 'var(--subtle)' }}>No refunds waiting.</p>}
        {refundsPending.map(b => (
          <div key={b.id} className="rounded-2xl p-4 flex flex-col gap-3" style={card}>
            <Details b={b} />
            {b.cancelReason && <p className="text-[12px]" style={{ color: 'var(--subtle)' }}>Reason: {b.cancelReason}</p>}
            <MerchantRefund booking={b} shopWallet={shopWallet} onDone={() => void refresh()} />
          </div>
        ))}
        <h3 className="display font-bold text-lg pt-1" style={{ color: 'var(--ink)' }}>Refunds completed ({refunded.length})</h3>
        {refunded.length === 0 && <p className="text-[14px]" style={{ color: 'var(--subtle)' }}>None yet.</p>}
        {refunded.map(b => <HistoryRow key={b.id} b={b} />)}
      </section>

      <section aria-labelledby="hist-h" className="flex flex-col gap-3">
        <h3 id="hist-h" className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>Booking history ({history.length})</h3>
        <p className="text-[12px]" style={{ color: 'var(--subtle)' }}>Every booking, newest activity first, with its latest status and timestamps (India time).</p>
        {history.length === 0 && !data.isLoading && <p className="text-[14px]" style={{ color: 'var(--subtle)' }}>No bookings yet.</p>}
        {history.map(b => <HistoryRow key={b.id} b={b} />)}
      </section>

      <MerchantFeedback />
    </div>
  )
}
