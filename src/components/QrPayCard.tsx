/**
 * QrPayCard — "Scan & Pay with USDC".
 * Encodes the merchant wallet address (VITE_BARBER_WALLET_ADDRESS) so a wallet
 * app can send USDC on Arc Testnet. Payments made this way are NOT tied to a
 * booking or verified receipt; the services below are the verified flow.
 */
import { useMemo } from 'react'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { useLang } from '@/lib/langContext'

const MERCHANT = (import.meta.env.VITE_BARBER_WALLET_ADDRESS as string | undefined) ?? ''
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/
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
      width="140"
      height="140"
      role="img"
      aria-label="QR code of the merchant wallet address"
      shapeRendering="crispEdges"
      style={{ background: '#F8FAFC', borderRadius: '12px', display: 'block' }}
    >
      <path d={path} fill="#0B0D10" />
    </svg>
  )
}

export function QrPayCard() {
  const { t } = useLang()
  const valid = ADDRESS_RE.test(MERCHANT)
  const short = valid ? `${MERCHANT.slice(0, 8)}…${MERCHANT.slice(-6)}` : ''

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(MERCHANT)
      toast.success('Address copied')
    } catch {
      toast.error('Could not copy — select the address manually')
    }
  }

  return (
    <div
      className="rounded-3xl p-4 flex items-center gap-4 w-full md:w-auto md:min-w-[380px]"
      style={{
        background: 'rgba(20,23,29,0.82)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        border: '1px solid var(--border-strong)',
        boxShadow: '0 12px 36px rgba(0,0,0,0.45)',
      }}
    >
      {valid ? <QrSvg text={MERCHANT} /> : (
        <div
          className="shrink-0 flex items-center justify-center text-center rounded-xl text-[13px] p-2"
          style={{ width: 140, height: 140, background: 'var(--surface)', color: 'var(--muted)', border: '1px solid var(--border)' }}
        >
          Merchant address not configured
        </div>
      )}
      <div className="min-w-0 flex flex-col gap-1.5">
        <p className="display font-bold text-base leading-snug" style={{ color: 'var(--ink)' }}>
          {t('qr.title')}
        </p>
        <p className="text-[13px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          {t('qr.note')}
        </p>
        <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--subtle)' }}>
          Arc Testnet · 5042002
        </p>
        {valid && (
          <button
            onClick={() => { void copy() }}
            className="mono text-[13px] text-left rounded-lg px-2.5 transition-all active:scale-95"
            style={{ minHeight: '40px', background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink-2)' }}
            aria-label={`Copy merchant address ${MERCHANT}`}
          >
            {short} ⧉
          </button>
        )}
      </div>
    </div>
  )
}
