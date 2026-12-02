/**
 * QrPayCard: "Scan & Pay with USDC". A standalone card that sits directly
 * below the hero banner (never over it).
 * Shows the NaiKiDukaan merchant wallet address as a QR code, in text, with a
 * copy button and a link to the Arc Testnet explorer so anyone can check the
 * shop's wallet. Payments made by scanning are NOT tied to a booking or a
 * verified receipt; the services below are the verified flow.
 */
import { useMemo } from 'react'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { useLang } from '@/lib/langContext'
import { MERCHANT_ADDRESS } from '@/lib/merchant'

const QUIET = 4
const EXPLORER_ADDRESS_URL = `https://explorer.testnet.arc.io/address/${MERCHANT_ADDRESS}`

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
      width="132"
      height="132"
      role="img"
      aria-label="QR code of the NaiKiDukaan merchant wallet address"
      shapeRendering="crispEdges"
      style={{ background: '#FBF5E6', borderRadius: 12, padding: 6, flexShrink: 0 }}
    >
      <path d={path} fill="#06130E" />
    </svg>
  )
}

export function QrPayCard() {
  const { t } = useLang()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(MERCHANT_ADDRESS)
      toast.success(t('qr.copied'))
    } catch {
      toast.error(t('qr.copyFail'))
    }
  }

  const goldAction = {
    minHeight: '44px',
    background: 'var(--platinum-gradient)',
    color: '#06130E',
    border: '1px solid #F7DC8F',
    boxShadow: 'var(--shadow-raised-gold)',
    textShadow: '0 1px 0 rgba(255,255,255,0.45)',
  } as const
  const emeraldAction = {
    minHeight: '44px',
    background: 'linear-gradient(180deg, #0B7A57 0%, #064A35 100%)',
    color: '#FBF5E6',
    border: '1.5px solid #F0CF70',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.40), inset 0 -3px 6px rgba(0,0,0,0.35), 0 3px 0 #04100B, 0 8px 14px rgba(0,0,0,0.5), 0 0 16px rgba(20,176,122,0.35)',
    textShadow: '0 1px 1px rgba(0,0,0,0.6)',
  } as const

  return (
    <div
      className="w-full flex flex-col items-center gap-4 rounded-2xl p-4 min-[420px]:flex-row min-[420px]:items-start"
      style={{ background: 'var(--surface)', border: '1.5px solid var(--border-strong)', boxShadow: 'var(--shadow-raised)' }}
    >
      <QrSvg text={MERCHANT_ADDRESS} />
      <div className="min-w-0 w-full flex flex-col gap-2 text-center min-[420px]:text-left">
        <p className="display font-bold text-base leading-snug" style={{ color: 'var(--ink)' }}>
          {t('qr.title')}
        </p>
        <p className="text-[13px] leading-relaxed" style={{ color: 'var(--muted)' }}>
          {t('qr.note')}
        </p>

        <div className="min-w-0">
          <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: 'var(--subtle)' }}>
            NaiKiDukaan · {t('qr.merchant')} · Arc Testnet
          </p>
          <p
            className="mt-0.5 break-all text-[12.5px] leading-snug [text-wrap:balance]"
            style={{ color: 'var(--ink)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
          >
            {MERCHANT_ADDRESS}
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-2 min-[420px]:justify-start">
          <button
            type="button"
            onClick={() => void copy()}
            className="raised-press rounded-xl px-3.5 text-[13px] font-bold"
            style={goldAction}
            aria-label={`${t('qr.copy')} ${MERCHANT_ADDRESS}`}
          >
            {t('qr.copy')} ⧉
          </button>
          <a
            href={EXPLORER_ADDRESS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="raised-press inline-flex items-center rounded-xl px-3.5 text-[13px] font-bold"
            style={emeraldAction}
          >
            {t('qr.explorer')} ↗
          </a>
        </div>
      </div>
    </div>
  )
}
