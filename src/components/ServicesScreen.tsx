/**
 * ServicesScreen — searchable/filterable USDC service catalogue.
 * Image-led list rows. Only the 6 USDC-eligible services with checkout access.
 */
import { useState } from 'react'
import { USDC_SERVICES } from '@/data/services'
import type { Service, ServiceCategory } from '@/types'

const CATEGORY_TABS: { id: ServiceCategory | 'all'; label: string }[] = [
  { id: 'all',      label: 'All' },
  { id: 'hair',     label: 'Hair' },
  { id: 'grooming', label: 'Grooming' },
  { id: 'beauty',   label: 'Beauty' },
  { id: 'care',     label: 'Care' },
]

interface Props {
  onSelectService: (s: Service) => void
  onBack: () => void
  initialCategory?: string
}

export function ServicesScreen({ onSelectService, onBack, initialCategory }: Props) {
  const [query, setQuery] = useState('')
  const validCategories: Array<ServiceCategory | 'all'> = ['all', 'hair', 'grooming', 'beauty', 'care']
  const startCat = (initialCategory && validCategories.includes(initialCategory as ServiceCategory | 'all'))
    ? initialCategory as ServiceCategory | 'all'
    : 'all'
  const [activeCategory, setActiveCategory] = useState<ServiceCategory | 'all'>(startCat)

  const filtered = USDC_SERVICES.filter(s => {
    const matchCat = activeCategory === 'all' || s.category === activeCategory
    const matchQ = !query || s.name.toLowerCase().includes(query.toLowerCase())
    return matchCat && matchQ
  })

  return (
    <div className="flex flex-col min-h-screen app-container">

      {/* ── Top bar ── */}
      <div
        className="sticky top-0 z-10 px-4 pt-4 pb-3"
        style={{ background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-3 mb-3">
          <button
            onClick={onBack}
            className="flex items-center justify-center rounded-xl shrink-0"
            style={{ width: '44px', height: '44px', background: 'var(--surface)', border: '1px solid var(--border)' }}
            aria-label="Back"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M11 4L6 9l5 5" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <h2
            className="font-bold text-xl flex-1"
            style={{ fontFamily: 'Space Grotesk, sans-serif', color: 'var(--ink)', letterSpacing: '-0.03em' }}
          >
            Services
          </h2>
          {/* Search */}
          <div className="relative">
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search…"
              className="rounded-xl text-[15px] pl-9 pr-3"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                color: 'var(--ink)',
                outline: 'none',
                width: '130px',
                height: '44px',
              }}
              aria-label="Search services"
            />
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="7" cy="7" r="5" stroke="var(--muted)" strokeWidth="1.5"/>
              <path d="M11 11l3 3" stroke="var(--muted)" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </div>
        </div>

        {/* Category filter pills */}
        <div className="flex gap-2 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
          {CATEGORY_TABS.map(tab => {
            const active = activeCategory === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveCategory(tab.id)}
                className="shrink-0 px-4 rounded-full text-[13px] font-bold transition-all"
                style={{
                  background: active ? 'linear-gradient(135deg,#14171D,#1B1F27)' : 'var(--surface)',
                  color: active ? '#E2E8F0' : 'var(--muted)',
                  border: active ? '1px solid rgba(226,232,240,0.5)' : '1px solid var(--border)',
                  minHeight: '36px',
                }}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Section heading ── */}
      {filtered.length > 0 && (
        <div className="px-4 pt-4 pb-2">
          <p
            className="text-[13px] font-bold uppercase tracking-widest"
            style={{ color: 'var(--muted)', letterSpacing: '0.12em' }}
          >
            {activeCategory === 'all' ? 'All Services' : `${activeCategory.charAt(0).toUpperCase() + activeCategory.slice(1)} Services`}
            <span className="ml-2 font-normal normal-case" style={{ color: 'var(--subtle)' }}>
              · Pay with USDC
            </span>
          </p>
        </div>
      )}

      {/* ── Service list ── */}
      <div className="px-4 pb-24 flex-1">
        {filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center gap-4">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
            >
              <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
                <circle cx="11" cy="11" r="8" stroke="var(--muted)" strokeWidth="1.5"/>
                <path d="M17 17l6 6" stroke="var(--muted)" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
            <p className="text-[15px] text-center" style={{ color: 'var(--muted)' }}>No services match your search.</p>
          </div>
        ) : (
          <ul className="card-grid pt-1" role="list">
            {filtered.map(service => (
              <li key={service.id}>
                <button
                  onClick={() => onSelectService(service)}
                  className="w-full text-left rounded-2xl overflow-hidden transition-all active:scale-[0.98]"
                  style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                  aria-label={`${service.name} – $${service.price} USDC, ${service.duration}`}
                >
                  <div className="flex items-stretch gap-0">
                    {/* Image — taller, left-anchored */}
                    <div
                      className="shrink-0 overflow-hidden rounded-l-2xl"
                      style={{
                        width: '110px',
                        height: '110px',
                        background: 'linear-gradient(135deg,#1B1F27,#0B0D10)',
                      }}
                    >
                      <img
                        src={service.image}
                        alt={service.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                        onError={e => { (e.currentTarget).style.opacity = '0' }}
                      />
                    </div>

                    {/* Info */}
                    <div className="flex-1 flex flex-col justify-between p-3.5">
                      <div>
                        <p className="font-semibold text-[15px] leading-snug" style={{ color: 'var(--ink)' }}>
                          {service.name}
                        </p>
                        <p className="text-[13px] mt-0.5" style={{ color: 'var(--muted)' }}>{service.duration}</p>
                        <p className="text-[13px] mt-1 leading-relaxed line-clamp-2" style={{ color: 'var(--subtle)' }}>
                          {service.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <div>
                          <span
                            className="font-bold text-base"
                            style={{ fontFamily: 'Space Grotesk, sans-serif', color: 'var(--accent)', letterSpacing: '-0.02em' }}
                          >
                            ${service.price}
                          </span>
                          <span className="text-[13px] ml-1" style={{ color: 'var(--subtle)' }}>USDC</span>
                        </div>
                        <div
                          className="flex items-center justify-center rounded-full shrink-0"
                          style={{ width: '32px', height: '32px', background: 'var(--platinum-gradient)' }}
                          aria-hidden="true"
                        >
                          <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                            <path d="M3 8h10M9 4l4 4-4 4" stroke="#0B0D10" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
