/**
 * PriceListScreen — NaiKiDukaan micro-USDC rates.
 * Reads directly from the USDC service catalogue (data/services.ts), so it can
 * never disagree with the Services tab or with what checkout charges.
 * Labels and service names are translated via the shared dictionary.
 */
import { useState } from 'react'
import { USDC_SERVICES } from '@/data/services'
import { useLang } from '@/lib/langContext'
import type { Service, ServiceCategory } from '@/types'

type Tab = ServiceCategory | 'all'

const TABS: Tab[] = ['all', 'core', 'desi', 'combo']
const SECTIONS: { id: ServiceCategory; image: string }[] = [
  { id: 'core',  image: '/images/services/category-core.webp' },
  { id: 'desi',  image: '/images/services/category-desi.webp' },
  { id: 'combo', image: '/images/services/category-combos.webp' },
]

interface Props {
  onBack: () => void
  onSelectService: (s: Service) => void
}

export function PriceListScreen({ onBack, onSelectService }: Props) {
  const { t, svcName } = useLang()
  const [activeTab, setActiveTab] = useState<Tab>('all')

  const sections = SECTIONS
    .filter(sec => activeTab === 'all' || sec.id === activeTab)
    .map(sec => ({ ...sec, items: USDC_SERVICES.filter(s => s.category === sec.id) }))

  return (
    <div className="flex flex-col min-h-screen app-container">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button
          onClick={onBack}
          className="flex items-center justify-center rounded-xl"
          style={{ width: '44px', height: '44px', background: 'var(--surface)', border: '1px solid var(--border)' }}
          aria-label="Back"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <path d="M11 4L6 9l5 5" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <h2 className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>{t('nav.pricelist')}</h2>
      </div>

      {/* Category tabs */}
      <div className="flex gap-2 px-4 pb-4 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        {TABS.map(tab => {
          const active = activeTab === tab
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              aria-pressed={active}
              className="shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold transition-all"
              style={{
                background: active ? 'var(--platinum-gradient)' : 'var(--surface)',
                color: active ? '#0B0D10' : 'var(--muted)',
                border: active ? 'none' : '1px solid var(--border)',
                minHeight: '40px',
              }}
            >
              {t(`cat.${tab}` as 'cat.all')}
            </button>
          )
        })}
      </div>

      {/* Sections */}
      <div className="px-4 pb-32 grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {sections.map(section => (
          <div
            key={section.id}
            className="rounded-2xl overflow-hidden"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <div className="relative">
              <div className="w-full overflow-hidden" style={{ aspectRatio: '2 / 1', background: 'linear-gradient(135deg,#1B1F27,#0B0D10)' }}>
                <img
                  src={section.image}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className="w-full h-full object-cover"
                  style={{ filter: 'none' }}
                  onError={e => { (e.currentTarget).style.opacity = '0' }}
                />
              </div>
              <div
                className="absolute inset-0 flex items-center px-4"
                style={{ background: 'linear-gradient(90deg, rgba(11,13,16,0.72) 0%, rgba(11,13,16,0.4) 40%, rgba(11,13,16,0) 75%)' }}
              >
                <h3 className="serif font-bold text-lg" style={{ color: '#F8FAFC', textShadow: '0 1px 8px rgba(0,0,0,0.55)' }}>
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
                    <span
                      className="text-[15px] font-semibold shrink-0 tabular-nums"
                      style={{ color: 'var(--accent)' }}
                    >
                      ${item.price} <span className="text-[13px] font-normal" style={{ color: 'var(--subtle)' }}>USDC</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {/* Currency note */}
        <div
          className="rounded-2xl px-4 py-3 md:col-span-2"
          style={{ background: 'rgba(226,232,240,0.06)', border: '1px solid var(--border)' }}
        >
          <p className="text-[13px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            {t('pl.note')}
          </p>
        </div>
      </div>
    </div>
  )
}
