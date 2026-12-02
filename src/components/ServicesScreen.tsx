/**
 * ServicesScreen — searchable, filterable USDC catalogue.
 * "Cards" view: 2-column image cards with quick add. "Rate List" view: grouped
 * price table with the category headers. Both share the search + category filter.
 */
import { useState } from 'react'
import { USDC_SERVICES } from '@/data/services'
import { ServiceCard } from '@/components/ServiceCard'
import { RateList } from '@/components/RateList'
import { useLang } from '@/lib/langContext'
import type { Service, ServiceCategory } from '@/types'

type Cat = ServiceCategory | 'all'
export type ServicesView = 'cards' | 'rates'

const CATEGORY_TABS: Cat[] = ['all', 'core', 'desi', 'combo']

interface Props {
  onSelectService: (s: Service) => void
  onBack: () => void
  initialCategory?: string
  initialView?: ServicesView
  cartQty: Record<string, number>
  onAdd: (s: Service) => void
  onChangeQty: (id: string, delta: number) => void
}

export function ServicesScreen({
  onSelectService, onBack, initialCategory, initialView = 'cards', cartQty, onAdd, onChangeQty,
}: Props) {
  const { t, svcName } = useLang()
  const [query, setQuery] = useState('')
  const [view, setView] = useState<ServicesView>(initialView)
  const startCat: Cat = CATEGORY_TABS.includes(initialCategory as Cat) ? (initialCategory as Cat) : 'all'
  const [activeCategory, setActiveCategory] = useState<Cat>(startCat)

  const q = query.trim().toLowerCase()
  const filtered = USDC_SERVICES.filter(s => {
    const matchCat = activeCategory === 'all' || s.category === activeCategory
    const matchQ = !q || (s.name + ' ' + svcName(s)).toLowerCase().includes(q)
    return matchCat && matchQ
  })

  return (
    <div className="flex flex-col min-h-screen app-container">
      {/* Top bar */}
      <div className="px-4 pt-4 pb-3" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3 mb-3">
          <button
            onClick={onBack}
            className="flex items-center justify-center rounded-xl shrink-0"
            style={{ width: '44px', height: '44px', background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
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
            {t('nav.services')}
          </h2>
          <div className="relative">
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t('svc.search')}
              className="rounded-xl text-[16px] pl-9 pr-3"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                color: 'var(--ink)',
                outline: 'none',
                width: '130px',
                height: '44px',
              }}
              aria-label={t('svc.search')}
            />
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="7" cy="7" r="5" stroke="var(--muted)" strokeWidth="1.5"/>
              <path d="M11 11l3 3" stroke="var(--muted)" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </div>
        </div>

        {/* Cards / Rate List toggle */}
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-2xl mb-3"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
          role="tablist"
          aria-label={t('nav.services')}
        >
          {(['cards', 'rates'] as const).map(v => {
            const active = view === v
            return (
              <button
                key={v}
                role="tab"
                aria-selected={active}
                onClick={() => setView(v)}
                className="rounded-xl text-[15px] font-bold transition-all"
                style={{
                  minHeight: '44px',
                  background: active ? 'var(--platinum-gradient)' : 'transparent',
                  color: active ? '#06130E' : 'var(--muted)',
                  boxShadow: active ? 'var(--shadow-raised-gold)' : 'none',
                }}
              >
                {t(v === 'cards' ? 'sv.cards' : 'sv.rates')}
              </button>
            )
          })}
        </div>

        {/* Category filter pills */}
        <div className="flex gap-2 overflow-x-auto pb-2.5 pt-0.5" style={{ scrollbarWidth: 'none' }}>
          {CATEGORY_TABS.map(id => {
            const active = activeCategory === id
            return (
              <button
                key={id}
                onClick={() => setActiveCategory(id)}
                className="shrink-0 px-4 rounded-full text-[13px] font-bold transition-all"
                style={{
                  background: active ? 'var(--platinum-gradient)' : 'var(--surface)',
                  color: active ? '#06130E' : 'var(--ink-2)',
                  border: active ? '1px solid #F7DC8F' : '1.5px solid var(--border-strong)',
                  boxShadow: active ? 'var(--shadow-raised-gold)' : 'var(--shadow-raised)',
                  minHeight: '44px',
                }}
              >
                {t(`cat.${id}` as 'cat.all')}
              </button>
            )
          })}
        </div>
      </div>

      {/* Content */}
      <div className="px-4 pt-4 pb-24 flex-1">
        {filtered.length === 0 ? (
          <div className="py-20 flex flex-col items-center gap-4">
            <p className="text-[15px] text-center" style={{ color: 'var(--muted)' }}>{t('svc.noMatch')}</p>
          </div>
        ) : view === 'cards' ? (
          <ul className="grid grid-cols-2 md:grid-cols-3 gap-3" role="list">
            {filtered.map(service => (
              <li key={service.id} className="flex">
                <ServiceCard
                  service={service}
                  qty={cartQty[service.id] ?? 0}
                  onOpen={onSelectService}
                  onAdd={onAdd}
                  onChangeQty={onChangeQty}
                />
              </li>
            ))}
          </ul>
        ) : (
          <RateList services={filtered} onSelectService={onSelectService} />
        )}
      </div>
    </div>
  )
}
