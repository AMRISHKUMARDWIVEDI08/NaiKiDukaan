/**
 * ProfileScreen — Wallet connection status, balance, and session info.
 * No login/accounts. Shows connected wallet details from wagmi.
 */
import { useState } from 'react'
import { useAccount, useChainId } from 'wagmi'
import { AppKitButton } from '@reown/appkit/react'
import { BalanceCard } from './BalanceCard'
import { getBookingsByWallet, type Booking } from '@/lib/bookings'

const ARC_TESTNET_CHAIN_ID = 5042002
const ARC_EXPLORER = 'https://explorer.testnet.arc.io'

interface Props {
  onTabChange: (tab: string) => void
}

function truncate(addr: string) {
  return addr.slice(0, 6) + '…' + addr.slice(-4)
}

export function ProfileScreen({ onTabChange: _onTabChange }: Props) {
  const { isConnected, address } = useAccount()
  const chainId = useChainId()
  const onArc = chainId === ARC_TESTNET_CHAIN_ID
  // Derive bookings during render — reading from localStorage is synchronous.
  // refreshKey increments when the user taps Refresh; address change also re-derives.
  const [refreshKey, setRefreshKey] = useState(0)
  const bookings: Booking[] = (address && refreshKey >= 0) ? getBookingsByWallet(address) : []

  return (
    <div className="flex flex-col app-container app-narrow px-4 pt-6 pb-28 gap-5">

      {/* Heading */}
      <div className="flex items-center gap-3 mb-1">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
          style={{ background: 'linear-gradient(135deg,#14171D,#1B1F27)', border: '1px solid var(--border-strong)' }}
          aria-hidden="true"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="7" r="3.5" stroke="#E2E8F0" strokeWidth="1.6"/>
            <path d="M3 18c0-3.9 3.1-7 7-7s7 3.1 7 7" stroke="#E2E8F0" strokeWidth="1.6" strokeLinecap="round"/>
          </svg>
        </div>
        <h2 className="display font-bold text-xl" style={{ color: 'var(--ink)', letterSpacing: '-0.03em' }}>
          Wallet
        </h2>
      </div>

      {/* Balance card */}
      <BalanceCard />

      {/* Connection details */}
      {isConnected && address ? (
        <div
          className="rounded-2xl overflow-hidden"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          {/* Header row */}
          <div
            className="px-4 py-3 flex items-center justify-between"
            style={{ borderBottom: '1px solid var(--border)', background: 'rgba(20,23,29,0.5)' }}
          >
            <span className="text-[13px] font-bold uppercase tracking-widest" style={{ color: 'var(--muted)', letterSpacing: '0.12em' }}>
              Connected Wallet
            </span>
            <span
              className="flex items-center gap-1.5 text-[13px] font-semibold px-2.5 py-1 rounded-full"
              style={{ background: 'rgba(90,173,122,0.15)', color: '#5aad7a', border: '1px solid rgba(90,173,122,0.3)' }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current inline-block" style={{ animation: 'pulse 2s infinite' }}/>
              Connected
            </span>
          </div>

          {/* Address */}
          <div className="px-4 py-3.5" style={{ borderBottom: '1px solid var(--border)' }}>
            <p className="text-[13px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--muted)' }}>Address</p>
            <p
              className="mono text-[15px] font-semibold break-all"
              style={{ color: 'var(--ink)', letterSpacing: '0.01em' }}
            >
              {address}
            </p>
            <p className="text-[13px] mt-1" style={{ color: 'var(--subtle)' }}>
              Short: {truncate(address)}
            </p>
          </div>

          {/* Network */}
          <div className="px-4 py-3.5">
            <p className="text-[13px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--muted)' }}>Network</p>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[15px] font-semibold" style={{ color: onArc ? 'var(--ink)' : 'var(--danger)' }}>
                  {onArc ? 'Arc Testnet' : `Chain ID ${chainId}`}
                </p>
                <p className="text-[13px] mt-0.5" style={{ color: 'var(--muted)' }}>
                  {onArc ? 'Chain ID 5042002 · Ready to pay' : 'Switch to Arc Testnet to make payments'}
                </p>
              </div>
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                style={{ background: onArc ? 'rgba(90,173,122,0.15)' : 'rgba(224,107,107,0.15)', border: `1px solid ${onArc ? 'rgba(90,173,122,0.3)' : 'rgba(224,107,107,0.3)'}` }}
                aria-hidden="true"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  {onArc
                    ? <path d="M2 7l3.5 3.5L12 3.5" stroke="#5aad7a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    : <><path d="M3 3l8 8M11 3l-8 8" stroke="#e06b6b" strokeWidth="2" strokeLinecap="round"/></>
                  }
                </svg>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          className="rounded-2xl p-6 flex flex-col items-center gap-4 text-center"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(226,232,240,0.1)', border: '1px solid var(--border-strong)' }}
            aria-hidden="true"
          >
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect x="3" y="8" width="22" height="16" rx="4" stroke="var(--accent)" strokeWidth="1.6"/>
              <path d="M3 13h22" stroke="var(--accent)" strokeWidth="1.6"/>
              <circle cx="20" cy="18" r="2.5" fill="var(--accent)" opacity="0.7"/>
            </svg>
          </div>
          <div>
            <p className="font-semibold text-base" style={{ color: 'var(--ink)' }}>No wallet connected</p>
            <p className="text-[15px] mt-1.5" style={{ color: 'var(--muted)' }}>
              Connect your wallet to view your balance and make USDC payments.
            </p>
          </div>
          <AppKitButton label="Connect Wallet" size="md" />
        </div>
      )}

      {/* Payment info section */}
      <div
        className="rounded-2xl px-4 py-4"
        style={{ background: 'rgba(20,23,29,0.5)', border: '1px solid var(--border)' }}
      >
        <p className="text-[13px] font-bold uppercase tracking-widest mb-3" style={{ color: 'var(--muted)', letterSpacing: '0.12em' }}>
          About Payments
        </p>
        <div className="flex flex-col gap-3">
          {[
            { icon: '🔒', title: 'Secure on-chain', desc: 'Direct USDC transfer on Arc Testnet' },
            { icon: '⚡', title: 'Instant confirmation', desc: 'Sub-second finality on Arc' },
            { icon: '💰', title: 'No extra fees', desc: 'Gas paid in USDC — no ETH needed' },
          ].map(item => (
            <div key={item.title} className="flex items-start gap-3">
              <span className="text-base shrink-0 mt-0.5">{item.icon}</span>
              <div>
                <p className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>{item.title}</p>
                <p className="text-[13px] mt-0.5" style={{ color: 'var(--muted)' }}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Booking history */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[13px] font-bold uppercase tracking-widest" style={{ color: 'var(--muted)', letterSpacing: '0.12em' }}>
            My Bookings
          </p>
          {bookings.length > 0 && (
            <button
              onClick={() => setRefreshKey(k => k + 1)}
              className="text-[13px] font-semibold px-3 py-1 rounded-lg"
              style={{ color: 'var(--accent)', background: 'rgba(226,232,240,0.1)' }}
            >
              Refresh
            </button>
          )}
        </div>

        {/* localStorage disclaimer */}
        <div
          className="rounded-xl px-3 py-2.5 mb-3 flex items-start gap-2"
          style={{ background: 'rgba(224,166,50,0.06)', border: '1px solid rgba(226,232,240,0.25)' }}
        >
          <p className="text-[13px] leading-relaxed" style={{ color: 'var(--subtle)' }}>
            ⚠ <strong style={{ color: 'var(--muted)' }}>Device-local only.</strong> These bookings are stored in your browser on this device.
            They are not secure or private — anyone using this device can view them.
            They are not confirmed appointments. Contact the salon directly to confirm.
          </p>
        </div>

        {!isConnected ? (
          <p className="text-[15px] text-center py-4" style={{ color: 'var(--muted)' }}>
            Connect your wallet to view bookings.
          </p>
        ) : bookings.length === 0 ? (
          <div
            className="rounded-2xl p-5 text-center"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <p className="text-[15px]" style={{ color: 'var(--muted)' }}>No bookings yet on this device.</p>
            <p className="text-[13px] mt-1" style={{ color: 'var(--subtle)' }}>
              Add services to cart and complete a payment to see a receipt here.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {bookings.map(b => (
              <div
                key={b.id}
                className="rounded-2xl overflow-hidden"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                {/* Status bar */}
                <div
                  className="px-4 py-2.5 flex items-center justify-between"
                  style={{
                    background: b.status === 'paid'
                      ? 'rgba(90,173,122,0.12)'
                      : b.status === 'failed'
                        ? 'rgba(224,107,107,0.12)'
                        : 'rgba(226,232,240,0.1)',
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <span className="mono text-[13px] font-semibold" style={{ color: 'var(--ink-2)' }}>{b.id}</span>
                  <span
                    className="text-[13px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      background: b.status === 'paid'
                        ? 'rgba(90,173,122,0.2)'
                        : b.status === 'failed'
                          ? 'rgba(224,107,107,0.2)'
                          : 'rgba(226,232,240,0.2)',
                      color: b.status === 'paid' ? '#5aad7a' : b.status === 'failed' ? '#e06b6b' : 'var(--accent)',
                    }}
                  >
                    {b.status === 'paid' ? '✓ Paid' : b.status === 'failed' ? '✗ Failed' : '⏳ Pending'}
                  </span>
                </div>

                {/* Details */}
                <div className="px-4 py-3 flex flex-col gap-1.5">
                  <div className="flex justify-between">
                    <span className="text-[13px]" style={{ color: 'var(--muted)' }}>Customer</span>
                    <span className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>{b.customerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[13px]" style={{ color: 'var(--muted)' }}>Appointment</span>
                    <span className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>
                      {b.appointmentDate} {b.appointmentTime}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[13px]" style={{ color: 'var(--muted)' }}>Services</span>
                    <span className="text-[13px] font-semibold text-right max-w-[55%]" style={{ color: 'var(--ink)' }}>
                      {b.items.map(i => `${i.service.name}${i.qty > 1 ? ` ×${i.qty}` : ''}`).join(', ')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[13px]" style={{ color: 'var(--muted)' }}>Total</span>
                    <span className="text-[13px] font-bold" style={{ color: 'var(--accent)' }}>
                      ${b.totalUsdc} USDC
                    </span>
                  </div>
                  {b.txHash && (
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-[13px]" style={{ color: 'var(--muted)' }}>Transaction</span>
                      <a
                        href={b.txUrl ?? `${ARC_EXPLORER}/tx/${b.txHash}`}
                        target="_blank" rel="noopener noreferrer"
                        className="text-[13px] font-semibold flex items-center gap-1"
                        style={{ color: 'var(--accent)' }}
                      >
                        {truncate(b.txHash)}
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                          <path d="M2 8L8 2M8 2H4M8 2v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                        </svg>
                      </a>
                    </div>
                  )}
                  <div className="flex justify-between mt-0.5">
                    <span className="text-[13px]" style={{ color: 'var(--subtle)' }}>Created</span>
                    <span className="text-[13px]" style={{ color: 'var(--subtle)' }}>
                      {new Date(b.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Testnet disclaimer */}
      <div
        className="rounded-2xl px-4 py-3"
        style={{ background: 'rgba(226,232,240,0.06)', border: '1px solid var(--border)' }}
      >
        <p className="text-[13px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          This app operates on <strong style={{ color: 'var(--ink-2)' }}>Arc Testnet</strong> (Chain ID 5042002).
          Payments use testnet USDC and have no real monetary value.
          The merchant address and all transactions are on the Arc Testnet only.
        </p>
      </div>
    </div>
  )
}
