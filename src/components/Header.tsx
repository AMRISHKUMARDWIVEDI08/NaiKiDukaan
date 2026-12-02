/**
 * Header — NaiKiDukaan
 * Obsidian glass header with platinum monogram and wallet connection.
 * Wallet: EIP-6963 Brave direct connect + AppKit modal for all others.
 */

import { AppKitButton } from '@reown/appkit/react'
import { useConnect, useConnectors, useAccount } from 'wagmi'
import { useLang } from '@/lib/langContext'
import { LANGS } from '@/lib/i18n'
import { VolumeKnob } from './VolumeKnob'

const BraveLogo = () => (
  <svg width="16" height="16" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="16" cy="16" r="16" fill="#FF5500"/>
    <path d="M22.5 10.5l-1.2-1.5H10.7L9.5 10.5l-2 5.5 1 1 .5-.5.5 1.5 2 2 1 3h7l1-3 2-2 .5-1.5.5.5 1-1-2-5.5z" fill="white"/>
    <path d="M16 19.5c-1.5 0-2.5-1-2.5-2.5s1-2.5 2.5-2.5 2.5 1 2.5 2.5-1 2.5-2.5 2.5z" fill="#FF5500"/>
  </svg>
)

const HubMonogram = () => (
  <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="NaiKiDukaan">
    <defs>
      <linearGradient id="hub-platinum" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#F8FAFC" />
        <stop offset="0.45" stopColor="#CBD5E1" />
        <stop offset="0.7" stopColor="#E2E8F0" />
        <stop offset="1" stopColor="#94A3B8" />
      </linearGradient>
    </defs>
    <path d="M20 2 L36 11 V29 L20 38 L4 29 V11 Z" fill="#14171D" stroke="url(#hub-platinum)" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M13.5 28 V12 L26.5 28 V12" stroke="url(#hub-platinum)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

function BraveConnectButton() {
  const { isConnected } = useAccount()
  const { connect, isPending } = useConnect()
  const connectors = useConnectors()
  // Brave announces itself via EIP-6963 with varying RDNS/name across versions:
  //   com.brave.wallet         — desktop and most Android builds
  //   brave                    — some Android Brave versions
  //   com.brave.wallet.inpage  — legacy inpage injection
  //   name "Brave Wallet" or "Brave" — display name variants
  const braveConnector = connectors.find(c =>
    c.id === 'com.brave.wallet' ||
    c.id === 'brave' ||
    c.id === 'com.brave.wallet.inpage' ||
    c.name === 'Brave Wallet' ||
    c.name === 'Brave'
  )
  if (isConnected || !braveConnector) return null
  return (
    <button
      onClick={() => connect({ connector: braveConnector })}
      disabled={isPending}
      className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold
                 transition-all active:scale-95 disabled:opacity-50"
      style={{
        background: 'linear-gradient(135deg,#FF5500 0%,#FF7722 100%)',
        color: '#fff',
        border: 'none',
        minHeight: '44px',
      }}
      aria-label="Connect Brave Wallet"
    >
      <BraveLogo />
      {isPending ? 'Connecting…' : 'Brave'}
    </button>
  )
}

interface HeaderProps {
  activeTab?: string
  onTabChange: (tab: string) => void
}

export function Header({ onTabChange }: HeaderProps) {
  const { lang, setLang, t } = useLang()
  return (
    <header
      className="sticky top-0 z-30"
      style={{
        background: 'rgba(11,13,16,0.82)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div className="flex items-center justify-between px-4 py-2.5 md:px-8 app-container">
        {/* Brand */}
        <button
          onClick={() => onTabChange('home')}
          className="flex items-center gap-3 min-h-[48px]"
          aria-label="Go to home"
        >
          <HubMonogram />
          <div>
            <p className="display text-base font-bold leading-tight" style={{ color: 'var(--ink)', letterSpacing: '-0.01em' }}>
              NaiKiDukaan
            </p>
            <p className="text-xs leading-tight hidden min-[380px]:block" style={{ color: 'var(--muted)' }}>
              {t('hdr.tag')}
            </p>
          </div>
        </button>

        {/* Wallet buttons */}
        <div className="flex items-center gap-2">
          <BraveConnectButton />
          <AppKitButton balance="hide" size="sm" label="Connect Wallet" loadingLabel="Connecting…" />
        </div>
      </div>
      {/* Language selector + music volume knob (own row: never overlaps logo, text or wallet buttons) */}
      <div className="app-container flex items-center gap-3 px-4 md:px-8 pb-2">
        <div
          className="flex flex-1 min-w-0 items-center gap-2 overflow-x-auto"
          style={{ scrollbarWidth: 'none' }}
          role="group"
          aria-label={t('lang.label')}
        >
          {LANGS.map(l => {
            const active = l.code === lang
            return (
              <button
                key={l.code}
                onClick={() => setLang(l.code)}
                lang={l.code}
                aria-pressed={active}
                className="shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition-all"
                style={{
                  minHeight: '36px',
                  background: active ? 'var(--platinum-gradient)' : 'var(--surface)',
                  color: active ? '#0B0D10' : 'var(--muted)',
                  border: active ? '1px solid transparent' : '1px solid var(--border)',
                }}
              >
                {l.label}
              </button>
            )
          })}
        </div>
        <VolumeKnob />
      </div>
    </header>
  )
}
