/**
 * ProfileScreen — Wallet connection status, balance, and session info.
 * Shows connected wallet details from wagmi and the booking sign-in (wallet signature)
 * that links bookings to this wallet on the server.
 */
import { useLang } from '@/lib/langContext'
import { useAccount, useChainId } from 'wagmi'
import { AppKitButton, useDisconnect } from '@reown/appkit/react'
import { BalanceCard } from './BalanceCard'
import { ProfileCard } from './ProfileCard'
import { HelpCard } from './HelpCard'
import { toast } from 'sonner'
import { useSession } from '@/lib/session'

const ARC_TESTNET_CHAIN_ID = 5042002

interface Props {
  onTabChange: (tab: string) => void
}

function truncate(addr: string) {
  return addr.slice(0, 6) + '…' + addr.slice(-4)
}

export function ProfileScreen({ onTabChange }: Props) {
  const { t } = useLang()
  const { isConnected, address } = useAccount()
  const chainId = useChainId()
  const onArc = chainId === ARC_TESTNET_CHAIN_ID
  const { disconnect } = useDisconnect()
  const session = useSession()

  return (
    <div className="flex flex-col app-container app-narrow px-4 pt-6 pb-28 gap-5">

      {/* Customer profile: photo, display name, edit */}
      <ProfileCard />

      {/* Heading */}
      <div className="flex items-center gap-3 mb-1">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
          style={{ background: 'linear-gradient(135deg,#0E2A20,#143A2D)', border: '1px solid var(--border-strong)' }}
          aria-hidden="true"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="7" r="3.5" stroke="#E6C168" strokeWidth="1.6"/>
            <path d="M3 18c0-3.9 3.1-7 7-7s7 3.1 7 7" stroke="#E6C168" strokeWidth="1.6" strokeLinecap="round"/>
          </svg>
        </div>
        <h2 className="display font-bold text-xl" style={{ color: 'var(--ink)', letterSpacing: '-0.03em' }}>
          Wallet
        </h2>
      </div>

      {/* Balance card */}
      <BalanceCard />

      {/* Booking account: wallet signature sign-in, merchant dashboard for the owner */}
      {isConnected && (
        <div
          className="rounded-2xl px-4 py-4 flex flex-col gap-3"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
        >
          <p className="text-[13px] font-bold uppercase tracking-widest" style={{ color: 'var(--muted)' }}>Booking account</p>
          {session.signedIn ? (
            <>
              <p className="text-[14px]" style={{ color: 'var(--ink-2)' }}>
                Signed in with this wallet. Your bookings are saved on the server and show on any device you sign in on.
              </p>
              <div className="flex flex-wrap gap-2">
                {session.isMerchant && (
                  <button
                    onClick={() => onTabChange('merchant')}
                    className="rounded-xl px-4 text-[14px] font-bold"
                    style={{ minHeight: '44px', background: 'var(--platinum-gradient)', color: '#06130E' }}
                  >
                    Merchant dashboard
                  </button>
                )}
                <button
                  onClick={() => void session.signOut()}
                  className="rounded-xl px-4 text-[14px] font-semibold"
                  style={{ minHeight: '44px', background: 'var(--surface-strong)', border: '1px solid var(--border)', color: 'var(--muted)' }}
                >
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[14px]" style={{ color: 'var(--muted)' }}>
                Sign in to see your bookings on any device. You sign one free message; no funds move and no private key is shared.
              </p>
              <button
                onClick={() => void session.signIn().catch(e => toast.error(/rejected|denied/i.test(String((e as Error)?.message)) ? 'Sign-in was cancelled in your wallet.' : ((e as Error)?.message ?? 'Sign-in failed.')))}
                disabled={session.signingIn}
                className="self-start rounded-xl px-4 text-[14px] font-bold disabled:opacity-60"
                style={{ minHeight: '44px', background: 'var(--platinum-gradient)', color: '#06130E' }}
              >
                {session.signingIn ? 'Waiting for wallet…' : 'Sign in with wallet'}
              </button>
            </>
          )}
        </div>
      )}

      {/* Connection details */}
      {isConnected && address ? (
        <div
          className="rounded-2xl overflow-hidden"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
        >
          {/* Header row */}
          <div
            className="px-4 py-3 flex items-center justify-between"
            style={{ borderBottom: '1px solid var(--border)', background: 'rgba(14,42,32,0.5)' }}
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

          {/* Disconnect */}
          <div className="px-4 py-3" style={{ borderTop: '1px solid var(--border)' }}>
            <button
              onClick={() => { void disconnect() }}
              className="w-full rounded-xl text-[15px] font-semibold transition-all active:scale-[0.99]"
              style={{ minHeight: '48px', background: 'rgba(224,107,107,0.1)', border: '1px solid rgba(224,107,107,0.35)', color: 'var(--danger)' }}
            >
              Disconnect
            </button>
          </div>
        </div>
      ) : (
        <div
          className="rounded-2xl p-6 flex flex-col items-center gap-4 text-center"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
        >
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center"
            style={{ background: 'rgba(230,193,104,0.1)', border: '1px solid var(--border-strong)' }}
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

      {/* Help & Feedback: below the wallet details */}
      <HelpCard />

      {/* Payment info section */}
      <div
        className="rounded-2xl px-4 py-4"
        style={{ background: 'rgba(14,42,32,0.5)', border: '1px solid var(--border)' }}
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

      {/* Bookings now live on their own tab */}
      <button
        onClick={() => onTabChange('bookings')}
        className="w-full rounded-2xl px-4 text-left text-[15px] font-semibold transition-all active:scale-[0.99]"
        style={{ minHeight: '52px', background: 'var(--surface)', border: '1px solid var(--border-strong)', color: 'var(--accent)' }}
      >
        {t('bk.view')}
      </button>

      {/* Testnet disclaimer */}
      <div
        className="rounded-2xl px-4 py-3"
        style={{ background: 'rgba(230,193,104,0.06)', border: '1px solid var(--border)' }}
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
