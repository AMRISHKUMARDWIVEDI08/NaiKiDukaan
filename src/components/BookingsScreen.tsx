/**
 * BookingsScreen — booked services, token and status, verified receipts.
 *
 * Honest by design:
 * - "Token" is the booking reference (BK-...). There is no shop backend, so the
 *   live queue position is NOT tracked; the screen says so.
 * - A receipt is shown only for bookings marked "paid", which the app sets only
 *   after the Arc Testnet Transfer log was verified (see PaymentSheet).
 * - Data lives in this browser's localStorage: device-local, not private.
 */
import { useState } from 'react'
import { useAccount } from 'wagmi'
import { AppKitButton } from '@reown/appkit/react'
import { getBookingsByWallet, type Booking } from '@/lib/bookings'
import { useLang } from '@/lib/langContext'
import { receiptFromBooking } from '@/lib/receipt'
import { ReceiptActions } from './ReceiptActions'

const EXPLORER_TX = 'https://explorer.testnet.arc.io/tx/'

function statusStyle(status: Booking['status']) {
  if (status === 'paid')   return { fg: '#5aad7a', bg: 'rgba(90,173,122,0.16)' }
  if (status === 'failed') return { fg: '#e06b6b', bg: 'rgba(224,107,107,0.16)' }
  return { fg: 'var(--accent)', bg: 'rgba(230,193,104,0.12)' }
}

export function BookingsScreen() {
  const { t, svcName } = useLang()
  const { address } = useAccount()
  const [refreshKey, setRefreshKey] = useState(0)

  // Read synchronously during render; refreshKey re-reads after "Refresh".
  const bookings: Booking[] = address && refreshKey >= 0
    ? [...getBookingsByWallet(address)].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : []

  return (
    <div className="flex flex-col app-container app-narrow px-4 pt-6 pb-28 gap-4">
      <div className="flex items-center justify-between">
        <h2 className="display font-bold text-xl" style={{ color: 'var(--ink)' }}>{t('nav.bookings')}</h2>
        {address && (
          <button
            onClick={() => setRefreshKey(k => k + 1)}
            className="rounded-xl px-3 text-[13px] font-semibold"
            style={{ minHeight: '44px', background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)', color: 'var(--muted)' }}
          >
            ↻
          </button>
        )}
      </div>

      <p className="text-[13px] leading-relaxed" style={{ color: 'var(--subtle)' }}>{t('bk.local')}</p>

      {!address ? (
        <div
          className="rounded-2xl px-4 py-8 flex flex-col items-center gap-4 text-center"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
        >
          <p className="text-[15px]" style={{ color: 'var(--muted)' }}>{t('bk.connect')}</p>
          <AppKitButton label="Connect Wallet" balance="hide" />
        </div>
      ) : bookings.length === 0 ? (
        <div
          className="rounded-2xl px-4 py-8 text-center"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
        >
          <p className="text-[15px]" style={{ color: 'var(--muted)' }}>{t('bk.empty')}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3" role="list">
          {bookings.map(b => {
            const st = statusStyle(b.status)
            const label = b.status === 'paid' ? t('bk.paid') : b.status === 'failed' ? t('bk.failed') : t('bk.pending')
            const receiptUrl = b.txUrl ?? (b.txHash ? EXPLORER_TX + b.txHash : '')
            // null unless the booking is "paid" (set only after the Transfer log was verified)
            const receipt = receiptFromBooking(b)
            return (
              <li
                key={b.id}
                className="rounded-2xl overflow-hidden"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
              >
                {/* Token + status */}
                <div className="px-4 py-3 flex items-center justify-between gap-3" style={{ background: st.bg, borderBottom: '1px solid var(--border)' }}>
                  <div className="min-w-0">
                    <p className="text-[12px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{t('bk.token')}</p>
                    <p className="mono text-[15px] font-bold truncate" style={{ color: 'var(--ink)' }}>{b.id}</p>
                  </div>
                  <span className="shrink-0 text-[13px] font-bold px-2.5 py-1 rounded-full" style={{ color: st.fg, border: `1px solid ${st.fg}` }}>
                    {label}
                  </span>
                </div>

                <div className="px-4 py-3 flex flex-col gap-2">
                  <div className="flex justify-between gap-3">
                    <span className="text-[13px]" style={{ color: 'var(--muted)' }}>{t('bk.when')}</span>
                    <span className="text-[13px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>
                      {b.appointmentDate} {b.appointmentTime}
                    </span>
                  </div>

                  <ul className="flex flex-col gap-1 pt-1" role="list">
                    {b.items.map(i => (
                      <li key={i.service.id} className="flex justify-between gap-3 text-[15px]">
                        <span style={{ color: 'var(--ink-2)' }}>{svcName(i.service)} × {i.qty}</span>
                        <span className="tabular-nums shrink-0" style={{ color: 'var(--ink)' }}>
                          ${(Math.round(parseFloat(i.service.price) * 100) * i.qty / 100).toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex justify-between pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                    <span className="text-[15px] font-bold" style={{ color: 'var(--ink)' }}>{t('cart.total')}</span>
                    <span className="display text-[15px] font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                      ${b.totalUsdc} USDC
                    </span>
                  </div>

                  {b.status === 'paid' && b.txHash && (
                    <div className="rounded-xl px-3 py-2.5 mt-1" style={{ background: 'rgba(90,173,122,0.1)', border: '1px solid rgba(90,173,122,0.3)' }}>
                      <p className="text-[13px] font-semibold" style={{ color: '#5aad7a' }}>✓ {t('bk.receipt')}</p>
                      <a
                        href={receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mono text-[13px] underline break-all inline-block py-1"
                        style={{ color: 'var(--ink-2)' }}
                      >
                        {b.txHash.slice(0, 10)}…{b.txHash.slice(-8)}
                      </a>
                      <a
                        href={receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-[13px] font-semibold py-1"
                        style={{ color: 'var(--accent)', minHeight: '32px' }}
                      >
                        {t('bk.viewTx')}
                      </a>
                      <ReceiptActions receipt={receipt} />
                    </div>
                  )}

                  {b.status === 'paid' && (
                    <p className="text-[13px] leading-relaxed" style={{ color: 'var(--subtle)' }}>{t('bk.queue')}</p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
