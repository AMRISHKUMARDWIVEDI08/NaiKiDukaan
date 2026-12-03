/**
 * Header — NaiKiDukaan
 * Obsidian glass header with platinum monogram and wallet connection.
 * Wallet: EIP-6963 Brave direct connect + AppKit modal for all others.
 */

import { useSyncExternalStore } from 'react'
import { AppKitButton } from '@reown/appkit/react'
import { useConnect, useConnectors, useAccount } from 'wagmi'
import { useLang } from '@/lib/langContext'
import { LANGS } from '@/lib/i18n'
import { VolumeKnob } from './VolumeKnob'
import { MusicToggle } from './MusicToggle'

/** True when the viewport is narrower than 360px (very small Android phones). */
const NARROW = '(max-width: 359px)'
const subscribeNarrow = (cb: () => void) => {
  const mq = window.matchMedia(NARROW)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
const useNarrow = () => useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false)

const BraveLogo = () => (
  <svg width="16" height="16" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="16" cy="16" r="16" fill="#FF5500"/>
    <path d="M22.5 10.5l-1.2-1.5H10.7L9.5 10.5l-2 5.5 1 1 .5-.5.5 1.5 2 2 1 3h7l1-3 2-2 .5-1.5.5.5 1-1-2-5.5z" fill="white"/>
    <path d="M16 19.5c-1.5 0-2.5-1-2.5-2.5s1-2.5 2.5-2.5 2.5 1 2.5 2.5-1 2.5-2.5 2.5z" fill="#FF5500"/>
  </svg>
)

const HubMonogram = () => (
  <svg
    className="h-9 w-9 min-[360px]:h-10 min-[360px]:w-10"
    width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="NaiKiDukaan"
    style={{ filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.7)) drop-shadow(0 0 7px rgba(230,193,104,0.35))', flexShrink: 0 }}
  >
    <defs>
      <linearGradient id="hub-platinum" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#FFF3B8" />
        <stop offset="0.35" stopColor="#F0CF70" />
        <stop offset="0.7" stopColor="#B8862B" />
        <stop offset="1" stopColor="#F6DD8E" />
      </linearGradient>
      <linearGradient id="hub-face" x1="20" y1="2" x2="20" y2="38" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#1F6B50" />
        <stop offset="1" stopColor="#08241A" />
      </linearGradient>
    </defs>
    <path d="M20 2 L36 11 V29 L20 38 L4 29 V11 Z" fill="url(#hub-face)" stroke="url(#hub-platinum)" strokeWidth="2" strokeLinejoin="round" />
    <path d="M20 4.6 L33.8 12.4" stroke="rgba(255,243,184,0.55)" strokeWidth="0.9" strokeLinecap="round" />
    <path d="M13.5 28 V12 L26.5 28 V12" transform="translate(0.7 1.3)" stroke="#2E1F04" strokeOpacity="0.85" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M13.5 28 V12 L26.5 28 V12" stroke="url(#hub-platinum)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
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
      className="raised-press flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 min-[400px]:px-4 text-[13px] font-bold disabled:opacity-50"
      style={{
        background: 'linear-gradient(135deg, rgba(255,243,184,0.22) 0%, rgba(212,161,47,0.34) 100%)',
        color: '#FBF5E6',
        border: '1px solid rgba(240,207,112,0.8)',
        boxShadow: 'var(--shadow-raised)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        minHeight: '44px',
        minWidth: '44px',
      }}
      aria-label="Connect Brave Wallet"
    >
      <BraveLogo />
      <span className="hidden min-[400px]:inline">{isPending ? 'Connecting…' : 'Brave'}</span>
    </button>
  )
}

interface HeaderProps {
  activeTab?: string
  onTabChange: (tab: string) => void
}

export function Header({ onTabChange }: HeaderProps) {
  const { lang, setLang, t } = useLang()
  const narrow = useNarrow()
  return (
    <header
      className="sticky top-0 z-30"
      style={{
        background: 'linear-gradient(180deg, rgba(22,86,63,0.94) 0%, rgba(6,19,14,0.9) 100%)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        borderBottom: '1px solid var(--border-strong)',
        boxShadow: 'inset 0 1px 0 rgba(255,238,176,0.28), 0 8px 20px rgba(0,0,0,0.5)',
      }}
    >
      <div className="flex items-center justify-between gap-2 px-3 min-[360px]:px-4 py-2.5 md:px-8 app-container">
        {/* Brand */}
        <button
          onClick={() => onTabChange('home')}
          className="flex min-w-0 items-center gap-2 min-[360px]:gap-3 min-h-[48px]"
          aria-label="Go to home"
        >
          <HubMonogram />
          <div>
            <p className="display text-[15px] min-[360px]:text-base font-bold leading-tight whitespace-nowrap" style={{ background: 'var(--gold-gradient)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent', letterSpacing: '-0.01em', filter: 'drop-shadow(0 1px 0 #5E4310) drop-shadow(0 2px 3px rgba(0,0,0,0.65))' }}>
              NaiKiDukaan
            </p>
            <p className="text-xs leading-tight hidden min-[380px]:block" style={{ color: 'var(--muted)' }}>
              {t('hdr.tag')}
            </p>
          </div>
        </button>

        {/* Wallet buttons */}
        <div className="flex shrink-0 items-center gap-2">
          <BraveConnectButton />
          <AppKitButton balance="hide" size={narrow ? 'sm' : 'md'} label="Connect Wallet" loadingLabel="Connecting…" />
        </div>
      </div>
      {/* Language selector + music ON/OFF + music volume knob (own row: never overlaps logo, text or wallet buttons) */}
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
                  color: active ? '#06130E' : 'var(--muted)',
                  border: active ? '1px solid transparent' : '1px solid var(--border)',
                }}
              >
                {l.label}
              </button>
            )
          })}
        </div>
        <MusicToggle />
        <VolumeKnob />
      </div>
    </header>
  )
}
