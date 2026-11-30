/**
 * PriceListScreen — full brand-neutral price list, displayed in USDC.
 * Amounts come from the INR menu via inrToUsdcDisplay (fixed display rule, not
 * a live rate). Items here are informational only: USDC checkout is limited to
 * the six services on the Services tab. "Price to be confirmed" is shown where
 * no amount is available. No competitor brand names.
 */
import { useState } from 'react'
import { INR_MENU, inrToUsdcDisplay } from '@/data/inrMenu'

const TOP_TABS = ['Hair', 'Hair Care', 'Beauty', 'Special']

interface Props {
  onBack: () => void
}


export function PriceListScreen({ onBack }: Props) {
  const [activeTab, setActiveTab] = useState('Hair')

  // Map display tabs to exact INR_MENU section titles (exact match — no overlap)
  const HAIR_TITLES     = ['Hair Cut & Styling', 'Ladies Hair Services']
  const HAIRCARE_TITLES = ['Hair Treatment & Hair Care']
  const BEAUTY_TITLES   = ['Hands, Feet & Nails', 'Makeup', 'Waxing & Threading', 'Facials & Skin Care']
  const SPECIAL_TITLES  = ['Massage & Body Care']

  const getSections = () => {
    switch (activeTab) {
      case 'Hair':     return INR_MENU.filter(s => HAIR_TITLES.includes(s.title))
      case 'Hair Care':return INR_MENU.filter(s => HAIRCARE_TITLES.includes(s.title))
      case 'Beauty':   return INR_MENU.filter(s => BEAUTY_TITLES.includes(s.title))
      case 'Special':  return INR_MENU.filter(s => SPECIAL_TITLES.includes(s.title))
      default:         return INR_MENU
    }
  }

  const sections = getSections().length > 0 ? getSections() : INR_MENU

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
        <h2 className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>Price List</h2>
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 px-4 pb-4 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        {TOP_TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold transition-all"
            style={{
              background: activeTab === tab ? 'var(--platinum-gradient)' : 'var(--surface)',
              color: activeTab === tab ? '#0B0D10' : 'var(--muted)',
              border: activeTab === tab ? 'none' : '1px solid var(--border)',
              minHeight: '36px',
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Sections */}
      <div className="px-4 pb-32 grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {sections.map(section => (
          <div
            key={section.title}
            className="rounded-2xl overflow-hidden"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            {/* Section image + title */}
            <div className="relative">
              <div className="h-20 w-full overflow-hidden"
                style={{ background: 'linear-gradient(135deg,#1B1F27,#0B0D10)' }}>
                <img src={section.image} alt={section.title} loading="lazy"
                  className="w-full h-full object-cover opacity-60"
                  onError={e => { (e.currentTarget).style.opacity = '0' }} />
              </div>
              <div
                className="absolute inset-0 flex items-center px-4"
                style={{ background: 'linear-gradient(90deg,rgba(11,13,16,0.85) 0%,transparent 100%)' }}
              >
                <h3 className="serif font-bold text-base" style={{ color: 'var(--ink)' }}>{section.title}</h3>
              </div>
            </div>

            {/* Items */}
            <div className="px-4 py-3">
              {section.items.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between py-2.5"
                  style={{
                    borderBottom: idx < section.items.length - 1
                      ? '1px solid var(--border)' : 'none',
                  }}
                >
                  <span className="text-[15px]" style={{ color: 'var(--ink-2)', flex: 1, marginRight: '8px' }}>
                    {item.name}
                  </span>
                  <span
                    className="text-[15px] font-semibold shrink-0 tabular-nums"
                    style={{
                      color: item.price === 'Price to be confirmed'
                        ? 'var(--muted)'
                        : 'var(--accent)',
                      fontStyle: item.price === 'Price to be confirmed' ? 'italic' : 'normal',
                      fontSize: item.price === 'Price to be confirmed' ? '13px' : undefined,
                    }}
                  >
                    {inrToUsdcDisplay(item.price)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Currency note */}
        <div
          className="rounded-2xl px-4 py-3 mt-2"
          style={{ background: 'rgba(226,232,240,0.06)', border: '1px solid var(--border)' }}
        >
          <p className="text-[13px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            All prices are listed in <strong style={{ color: 'var(--ink-2)' }}>USDC</strong>.
            Online USDC checkout is available for the six services on the Services tab.
          </p>
        </div>
      </div>
    </div>
  )
}
