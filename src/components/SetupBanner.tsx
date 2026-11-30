/**
 * SetupBanner — sirf tab dikhta hai jab VITE_BARBER_WALLET_ADDRESS .env mein nahi hai.
 * WalletConnect advisory hata di gayi — Brave Wallet bina uske kaam karta hai.
 */

import { AlertCircle } from 'lucide-react'

import { MERCHANT_ADDRESS } from '@/lib/merchant'

const BARBER_ADDRESS: string | undefined = MERCHANT_ADDRESS
const barberConfigured =
  Boolean(BARBER_ADDRESS) && BARBER_ADDRESS.startsWith('0x') && BARBER_ADDRESS.length === 42

export function SetupBanner() {
  if (barberConfigured) return null

  return (
    <div
      className="mx-4 rounded-2xl p-4"
      style={{
        background: 'rgba(224,107,107,0.07)',
        border: '1px solid rgba(224,107,107,0.28)',
      }}
    >
      <div className="flex items-start gap-2.5 mb-2">
        <AlertCircle className="size-4 shrink-0 mt-0.5" style={{ color: 'var(--danger)' }} />
        <p className="text-[13px] font-semibold" style={{ color: 'var(--danger)' }}>
          Payment address not set
        </p>
      </div>
      <p className="text-[13px] leading-relaxed mb-2.5" style={{ color: 'var(--muted)' }}>
        To enable payments, add your Arc Testnet public address to{' '}
        <span className="mono font-semibold" style={{ color: 'var(--ink-2)' }}>.env</span>:
      </p>
      <div
        className="rounded-xl p-3 mono text-[13px] leading-relaxed break-all select-all"
        style={{ background: 'var(--surface-muted)', color: 'var(--ink-2)' }}
      >
        VITE_BARBER_WALLET_ADDRESS=0x…
      </div>
      <p className="mt-2 text-[13px] leading-relaxed" style={{ color: 'var(--subtle)' }}>
        Public address only — never share your seed phrase or private key.
      </p>
    </div>
  )
}
