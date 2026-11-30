/**
 * QrPayCard — "Scan & Pay with USDC". A standalone card that sits directly
 * below the hero banner (never over it).
 * Encodes the merchant wallet address so a wallet app can send USDC on Arc
 * Testnet. Payments made this way are NOT tied to a booking or verified
 * receipt; the services below are the verified flow.
 */
import { useMemo } from 'react'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { useLang } from '@/lib/langContext'
import { MERCHANT_ADDRESS } from '@/lib/merchant'

const QUIET = 4

function QrSvg({ text }: { text: string }) {
  const { size, path } = useMemo(() => {
    const qr = QRCode.create(text, { errorCorrectionLevel: 'M' })
    const n = qr.modules.size
    let d = ''
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (qr.modules.get(y, x)) d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`
      }
    }
    return { size: n + QUIET * 2, path: d }
  }, [text])

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={132}
      height={132}
      role="img"
      aria-label="QR code of the merchant wallet address"
      shapeRendering="crispEdges"
      style={{ background: '#F8FAFC', borderRadius: 14, flexShrink: 0 }}
    >
      <path d={path} fill="#0B0D10" />
    </svg>
  )
}

export function QrPayCard() {
  const { t } = useLang()
  const short = `${MERCHANT_ADDRESS.slice(0, 8)}…${MERCHANT_ADDRESS.slice(-6)}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(MERCHANT_ADDRESS)
      toast.success('Address copied')
    } catch {
      toast.error('Could not copy — select the address manually')
    }
  }

  return (
    <div
      className="flex flex-col min-[420px]:flex-row items-center min-[420px]:items-start gap-4 rounded-2xl p-4 w-full"
      style={{ background: 'var(--surface)', border: '1px solid var(--border-strong)' }}
    >
      <QrSvg text={MERCHANT_ADDRESS} />
      <div className="min-w-0 flex flex-col gap-1.5 text-center min-[420px]:text-left">
        <p className="display font-bold text-base leading-snug" style={{ color: 'var(--ink)' }}>
          {t('qr.title')}
        </p>
        <p className="text-[13px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          {t('qr.note')}
        </p>
        <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--subtle)' }}>
          Arc Testnet · 5042002
        </p>
        <button
          onClick={() => { void copy() }}
          className="mono text-[13px] rounded-lg px-2.5 transition-all active:scale-95 self-center min-[420px]:self-start"
          style={{ minHeight: '44px', background: 'var(--surface-strong)', color: 'var(--ink-2)', border: '1px solid var(--border)' }}
          aria-label={`Copy merchant address ${MERCHANT_ADDRESS}`}
        >
          {short} ⧉
        </button>
      </div>
    </div>
  )
}
