/**
 * FloatingCartBar — "2 services • $0.80 USDC  Go to Cart →" pinned just above
 * the bottom dock whenever the cart has items. Purely a shortcut to the cart.
 */
import { useLang } from '@/lib/langContext'

interface Props {
  count: number
  totalUsdc: string
  onGoToCart: () => void
}

export function FloatingCartBar({ count, totalUsdc, onGoToCart }: Props) {
  const { t } = useLang()
  if (count <= 0) return null

  return (
    <div
      className="fixed left-0 right-0 z-30 flex justify-center px-3 pointer-events-none"
      style={{ bottom: 'calc(max(12px, env(safe-area-inset-bottom, 0px)) + 86px)' }}
    >
      <button
        onClick={onGoToCart}
        className="pointer-events-auto w-full flex items-center justify-between gap-3 px-4 rounded-2xl transition-all active:scale-[0.98]"
        style={{
          maxWidth: '520px',
          minHeight: '52px',
          background: 'rgba(14,42,32,0.9)',
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          border: '1px solid var(--border-strong)',
          boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
        }}
        aria-label={`${count} ${count === 1 ? t('bar.service') : t('bar.services')}, $${totalUsdc} USDC. ${t('bar.goCart')}`}
      >
        <span className="text-[15px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>
          {count} {count === 1 ? t('bar.service') : t('bar.services')} • ${totalUsdc} USDC
        </span>
        <span
          className="shrink-0 rounded-xl px-3 py-2 text-[14px] font-bold"
          style={{ background: 'var(--platinum-gradient)', color: '#06130E', boxShadow: 'var(--shadow-raised-gold)' }}
        >
          {t('bar.goCart')} →
        </span>
      </button>
    </div>
  )
}
