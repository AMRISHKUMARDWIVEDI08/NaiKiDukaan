/**
 * ServiceDetailScreen — large image, description, inclusions, price, Add to Cart.
 * Ivory detail panel on forest-green background.
 */
import type { Service } from '@/types'
import { useLang } from '@/lib/langContext'

interface Props {
  service: Service
  onBack: () => void
  onAddToCart: (s: Service) => void
}

export function ServiceDetailScreen({ service, onBack, onAddToCart }: Props) {
  const { t, svcName } = useLang()
  return (
    <div className="flex flex-col min-h-screen app-container app-narrow">

      {/* ── Hero image — taller, full bleed ── */}
      <div
        className="relative overflow-hidden"
        style={{ height: '280px', background: 'linear-gradient(135deg,#143A2D,#06130E)' }}
      >
        <img
          src={service.image}
          alt={svcName(service)}
          className="w-full h-full object-cover"
          onError={e => { (e.currentTarget).style.opacity = '0' }}
        />
        {/* Gradient overlay */}
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(180deg,rgba(6,19,14,0.55) 0%,transparent 35%,rgba(6,19,14,0.85) 100%)' }}
          aria-hidden="true"
        />

        {/* Back button */}
        <button
          onClick={onBack}
          className="absolute top-4 left-4 flex items-center justify-center rounded-xl"
          style={{
            width: '44px', height: '44px',
            background: 'rgba(6,19,14,0.75)',
            border: '1px solid rgba(230,193,104,0.3)',
            backdropFilter: 'blur(8px)',
          }}
          aria-label="Back"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <path d="M11 4L6 9l5 5" stroke="#FBF5E6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>

        {/* Price overlay on hero */}
        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
          <div>
            <h2
              className="font-bold text-2xl leading-tight"
              style={{ fontFamily: 'Georgia, serif', color: '#FBF5E6' }}
            >
              {svcName(service)}
            </h2>
            <div className={service.duration ? 'flex items-center gap-2 mt-1' : 'hidden'}>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="6" stroke="rgba(251,245,230,0.5)" strokeWidth="1.5"/>
                <path d="M8 5v3.5l2 1.5" stroke="rgba(251,245,230,0.5)" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
              <span className="text-[13px]" style={{ color: 'rgba(251,245,230,0.65)' }}>{service.duration}</span>
            </div>
          </div>
          <div
            className="rounded-2xl px-3 py-2 text-right"
            style={{ background: 'rgba(6,19,14,0.7)', backdropFilter: 'blur(8px)', border: '1px solid rgba(230,193,104,0.35)' }}
          >
            <p
              className="font-bold text-2xl"
              style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#E6C168', letterSpacing: '-0.03em' }}
            >
              ${service.price}
            </p>
            <p className="text-[13px]" style={{ color: 'rgba(251,245,230,0.6)' }}>USDC</p>
          </div>
        </div>
      </div>

      {/* ── Content panel ── */}
      <div className="flex-1 px-4 pt-5 pb-4">

        {/* Badges row */}
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {service.duration && (
            <span
              className="px-3 py-1 rounded-full text-[13px] font-semibold"
              style={{ background: 'rgba(230,193,104,0.12)', border: '1px solid rgba(230,193,104,0.3)', color: 'var(--accent)' }}
            >
              {service.duration}
            </span>
          )}
          <span
            className="px-3 py-1 rounded-full text-[13px] font-semibold"
            style={{ background: 'rgba(90,173,122,0.1)', border: '1px solid rgba(90,173,122,0.25)', color: '#5aad7a' }}
          >
            For Everyone
          </span>
          <span
            className="px-3 py-1 rounded-full text-[13px] font-semibold capitalize"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)', color: 'var(--muted)' }}
          >
            {t(`cat.${service.category}` as 'cat.core')}
          </span>
        </div>

        {/* Description */}
        <p className="text-[15px] leading-relaxed mb-5" style={{ color: 'var(--ink-2)' }}>
          {service.description}
        </p>

        {/* What's included */}
        <div
          className="rounded-2xl px-4 py-4 mb-4"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
        >
          <p
            className="text-[13px] font-bold uppercase tracking-widest mb-3"
            style={{ color: 'var(--muted)', letterSpacing: '0.12em' }}
          >
            What's included
          </p>
          <ul className="flex flex-col gap-2.5">
            {service.inclusions.map(item => (
              <li key={item} className="flex items-center gap-3">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(230,193,104,0.15)', border: '1px solid rgba(230,193,104,0.4)' }}
                  aria-hidden="true"
                >
                  <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
                    <path d="M1.5 4.5L3.5 6.5L7.5 2.5" stroke="#E6C168" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <span className="text-[15px]" style={{ color: 'var(--ink-2)' }}>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Payment info panel */}
        <div
          className="rounded-2xl px-4 py-3.5"
          style={{ background: 'rgba(14,42,32,0.6)', border: '1px solid rgba(230,193,104,0.25)' }}
        >
          <div className="flex items-center gap-2 mb-1.5">
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
              style={{ background: 'rgba(230,193,104,0.2)' }}
              aria-hidden="true"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="5.5" stroke="#E6C168" strokeWidth="1.5"/>
                <text x="8" y="12" textAnchor="middle" fontSize="8" fill="#E6C168" fontFamily="sans-serif" fontWeight="bold">$</text>
              </svg>
            </div>
            <p className="text-[13px] font-bold" style={{ color: 'var(--accent)' }}>Pay with Arc USDC</p>
          </div>
          <p className="text-[13px]" style={{ color: 'var(--muted)' }}>
            Secure on-chain payment · Arc Testnet · Fast confirmation
          </p>
        </div>
      </div>

      {/* ── Add to Cart CTA — inside scroll column, above tab bar ── */}
      <div className="px-4 pb-4 pt-2">
        <button
          onClick={() => onAddToCart(service)}
          className="w-full py-4 rounded-2xl font-bold text-[15px] flex items-center justify-between px-5 transition-all active:scale-[0.98]"
          style={{
            background: 'linear-gradient(135deg,#0E2A20 0%,#1f5040 100%)',
            border: '1px solid rgba(230,193,104,0.5)',
            color: '#FBF5E6',
            minHeight: '56px',
            boxShadow: '0 4px 24px rgba(0,0,0,0.4)',
          }}
          aria-label={`${t('det.addToCart')}: ${svcName(service)}`}
        >
          <span>{t('det.addToCart')}</span>
          <span
            className="font-bold"
            style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#E6C168' }}
          >
            ${service.price} USDC →
          </span>
        </button>
      </div>
    </div>
  )
}
