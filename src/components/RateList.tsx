/**
 * RateList — grouped USDC price table with the image category headers.
 * Used by the "Rate List" view of the Services screen. Rows open the detail page.
 */
import { useLang } from '@/lib/langContext'
import type { Service, ServiceCategory } from '@/types'

const SECTIONS: { id: ServiceCategory; image: string }[] = [
  { id: 'core',  image: '/images/services/category-core.webp' },
  { id: 'desi',  image: '/images/services/category-desi.webp' },
  { id: 'combo', image: '/images/services/category-combos.webp' },
]

interface Props {
  services: Service[]
  onSelectService: (s: Service) => void
}

export function RateList({ services, onSelectService }: Props) {
  const { t, svcName } = useLang()
  const sections = SECTIONS
    .map(sec => ({ ...sec, items: services.filter(s => s.category === sec.id) }))
    .filter(sec => sec.items.length > 0)

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      {sections.map(section => (
        <div
          key={section.id}
          className="rounded-2xl overflow-hidden"
          style={{ background: 'var(--surface)', border: '1.5px solid var(--border-strong)', boxShadow: 'var(--shadow-raised)' }}
        >
          <div className="relative">
            <div className="w-full overflow-hidden" style={{ aspectRatio: '2 / 1', background: 'linear-gradient(135deg,#143A2D,#06130E)' }}>
              <img
                src={section.image}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
                style={{ filter: 'none' }}
                onError={e => { (e.currentTarget).style.opacity = '0' }}
              />
            </div>
            <div
              className="absolute inset-0 flex items-center px-4"
              style={{ background: 'linear-gradient(90deg, rgba(6,19,14,0.72) 0%, rgba(6,19,14,0.4) 40%, rgba(6,19,14,0) 75%)' }}
            >
              <h3 className="serif font-bold text-lg" style={{ color: '#FBF5E6', textShadow: '0 1px 8px rgba(0,0,0,0.55)' }}>
                {t(`cat.${section.id}` as 'cat.core')}
              </h3>
            </div>
          </div>

          <ul className="px-2 py-1" role="list">
            {section.items.map((item, idx) => (
              <li key={item.id}>
                <button
                  onClick={() => onSelectService(item)}
                  className="w-full flex items-center justify-between gap-3 px-2 text-left transition-all active:scale-[0.99]"
                  style={{
                    minHeight: '52px',
                    borderBottom: idx < section.items.length - 1 ? '1px solid var(--border)' : 'none',
                  }}
                  aria-label={`${svcName(item)} – $${item.price} USDC`}
                >
                  <span className="text-[15px]" style={{ color: 'var(--ink-2)', flex: 1 }}>
                    {svcName(item)}
                  </span>
                  <span className="text-[15px] font-semibold shrink-0 tabular-nums" style={{ color: 'var(--accent)' }}>
                    ${item.price} <span className="text-[13px] font-normal" style={{ color: 'var(--subtle)' }}>USDC</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div
        className="rounded-2xl px-4 py-3 md:col-span-2"
        style={{ background: 'rgba(230,193,104,0.06)', border: '1px solid var(--border)' }}
      >
        <p className="text-[13px] leading-relaxed" style={{ color: 'var(--muted)' }}>{t('pl.note')}</p>
      </div>
    </div>
  )
}
