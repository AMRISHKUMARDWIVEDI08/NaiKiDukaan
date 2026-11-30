/**
 * HomeScreen — Unisex Hub premium landing page.
 * Forest green / ivory / champagne gold premium salon experience.
 */
import { BalanceCard } from './BalanceCard'
import { USDC_SERVICES } from '@/data/services'
import type { Service } from '@/types'

interface Props {
  onTabChange: (tab: string) => void
  onSelectService: (s: Service) => void
}

/* ── Category shortcut icons (inline SVG, no emoji) ── */
function HairIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 3c0 4 2 6 2 9s-1 4-1 7" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M12 2c0 4.5 2.5 7 2.5 10.5s-1 4.5-1 8.5" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M17 4c0 3.5 1.5 5.5 1.5 8.5s-1.5 5-1.5 8.5" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M5 8 Q9 6 12 8 Q15 6 19 8" stroke="rgba(226,232,240,0.4)" strokeWidth="1" fill="none"/>
    </svg>
  )
}
function GroomingIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <ellipse cx="12" cy="9" rx="5" ry="6" stroke="#E2E8F0" strokeWidth="1.8"/>
      <path d="M7 15 Q6 20 8 22 Q10 24 12 23 Q14 24 16 22 Q18 20 17 15" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
      <path d="M9 15 Q12 18 15 15" stroke="#E2E8F0" strokeWidth="1.4" strokeLinecap="round" fill="none"/>
    </svg>
  )
}
function BeautyIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2 L13.5 8.5 L20 9 L14.5 13 L16.5 20 L12 16 L7.5 20 L9.5 13 L4 9 L10.5 8.5Z" stroke="#E2E8F0" strokeWidth="1.6" fill="none" strokeLinejoin="round"/>
      <circle cx="12" cy="11" r="2.5" fill="rgba(226,232,240,0.3)" stroke="#E2E8F0" strokeWidth="1"/>
    </svg>
  )
}
function CareIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21 C12 21 4 15 4 9.5 A4.5 4.5 0 0 1 12 7.5 A4.5 4.5 0 0 1 20 9.5 C20 15 12 21 12 21Z" stroke="#E2E8F0" strokeWidth="1.8" fill="rgba(226,232,240,0.12)"/>
      <path d="M9 11 Q12 9 15 11" stroke="#E2E8F0" strokeWidth="1.2" strokeLinecap="round"/>
    </svg>
  )
}

const CATEGORIES = [
  { id: 'hair',     label: 'Hair',     Icon: HairIcon },
  { id: 'grooming', label: 'Grooming', Icon: GroomingIcon },
  { id: 'beauty',   label: 'Beauty',   Icon: BeautyIcon },
  { id: 'care',     label: 'Care',     Icon: CareIcon },
]

function ServiceCard({ service, onClick }: { service: Service; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="text-left rounded-2xl overflow-hidden transition-all active:scale-[0.97] w-full"
      style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
      aria-label={`${service.name} – $${service.price} USDC`}
    >
      {/* Image — taller crop */}
      <div
        className="w-full overflow-hidden"
        style={{ height: '140px', background: 'linear-gradient(135deg,#1B1F27,#0B0D10)' }}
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
      <div className="p-3.5">
        <p className="font-semibold text-[15px] leading-snug" style={{ color: 'var(--ink)' }}>
          {service.name}
        </p>
        <p className="text-[13px] mt-0.5" style={{ color: 'var(--muted)' }}>{service.duration}</p>
        <div className="flex items-center justify-between mt-2.5">
          <div>
            <span className="display font-bold text-base" style={{ color: 'var(--accent)' }}>
              ${service.price}
            </span>
            <span className="text-[13px] ml-1" style={{ color: 'var(--subtle)' }}>USDC</span>
          </div>
          <div
            className="flex items-center justify-center rounded-full"
            style={{
              width: '30px', height: '30px',
              background: 'var(--platinum-gradient)',
            }}
            aria-hidden="true"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
              <path d="M3 8h10M9 4l4 4-4 4" stroke="#0B0D10" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>
      </div>
    </button>
  )
}

export function HomeScreen({ onTabChange, onSelectService }: Props) {
  const featured = USDC_SERVICES.slice(0, 4)

  return (
    <div className="flex flex-col">

      {/* ─────────────────────────────────────────────
          HERO — editorial salon photography background
          with text overlay and gradient fade
      ───────────────────────────────────────────── */}
      <div
        className="relative overflow-hidden"
        style={{ minHeight: '300px' }}
      >
        {/* Background salon photo */}
        <img
          src="/images/services/hero-bg.svg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover"
        />
        {/* Gradient overlay — dark at top (header fade) and bottom (text zone) */}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, rgba(11,13,16,0.72) 0%, rgba(11,13,16,0.25) 35%, rgba(11,13,16,0.85) 100%)',
          }}
          aria-hidden="true"
        />

        {/* Hero content */}
        <div className="relative px-5 pt-10 pb-14 app-container flex flex-col justify-end h-full" style={{ minHeight: '300px' }}>
          {/* Spacer pushes text to bottom */}
          <div className="flex-1" />
          {/* Eyebrow */}
          <p
            className="text-[13px] font-bold uppercase tracking-widest mb-2"
            style={{ color: 'var(--accent)', letterSpacing: '0.18em' }}
          >
            Look Good · Feel Better
          </p>
          {/* Heading */}
          <h1
            className="font-bold mb-2"
            style={{
              fontFamily: 'Georgia, Times New Roman, serif',
              fontSize: '2.8rem',
              lineHeight: 1.0,
              color: '#F8FAFC',
              letterSpacing: '-0.02em',
              textShadow: '0 2px 12px rgba(0,0,0,0.5)',
            }}
          >
            Unisex<br/>
            <span style={{ color: '#E2E8F0' }}>Hub</span>
          </h1>
          <p
            className="text-[15px] font-medium mb-2"
            style={{ color: 'rgba(248,250,252,0.82)', textShadow: '0 1px 6px rgba(0,0,0,0.5)' }}
          >
            Premium Salon for Everyone
          </p>
          <div
            className="flex items-center gap-2 text-[13px]"
            style={{ color: 'rgba(248,250,252,0.5)' }}
          >
            {['Style','Care','Confidence'].map((word, i) => (
              <span key={word} className="flex items-center gap-2">
                {i > 0 && <span style={{ color: 'rgba(226,232,240,0.55)' }}>·</span>}
                {word}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────
          BALANCE CARD — lifted above hero bottom edge
      ───────────────────────────────────────────── */}
      <div className="-mt-6 px-4 pb-5 app-container w-full">
        <BalanceCard />
      </div>

      {/* ─────────────────────────────────────────────
          CATEGORY SHORTCUTS
      ───────────────────────────────────────────── */}
      <div className="px-4 pb-5 app-container w-full">
        <div className="grid grid-cols-4 gap-2.5">
          {CATEGORIES.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => onTabChange(`services:${id}`)}
              className="flex flex-col items-center gap-2 py-3.5 rounded-2xl transition-all active:scale-95"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                minHeight: '76px',
              }}
              aria-label={`Browse ${label} services`}
            >
              <Icon />
              <span className="text-[13px] font-semibold" style={{ color: 'var(--muted)' }}>
                {label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* ─────────────────────────────────────────────
          FEATURED SERVICES — 2-column image cards
      ───────────────────────────────────────────── */}
      <div className="px-4 pb-5 app-container w-full">
        <div className="flex items-center justify-between mb-3.5">
          <span
            className="text-[13px] font-bold uppercase tracking-widest"
            style={{ color: 'var(--muted)', letterSpacing: '0.12em' }}
          >
            Featured Services
          </span>
          <button
            onClick={() => onTabChange('services')}
            className="text-[13px] font-bold"
            style={{
              color: 'var(--accent)',
              minHeight: '44px',
              paddingLeft: '10px',
              paddingRight: '2px',
            }}
          >
            See All →
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {featured.map(service => (
            <ServiceCard
              key={service.id}
              service={service}
              onClick={() => onSelectService(service)}
            />
          ))}
        </div>
      </div>

      {/* ─────────────────────────────────────────────
          BROWSE-ALL CTA
      ───────────────────────────────────────────── */}
      <div className="px-4 pb-5 app-container w-full">
        <button
          onClick={() => onTabChange('services')}
          className="w-full py-4 rounded-2xl font-bold text-[15px] transition-all active:scale-[0.98]"
          style={{
            background: 'var(--platinum-gradient)',
            color: '#0B0D10',
            minHeight: '52px',
          }}
        >
          Browse All Services
        </button>
      </div>

      {/* ─────────────────────────────────────────────
          PRICE LIST TEASER
      ───────────────────────────────────────────── */}
      <div className="px-4 pb-5 app-container w-full">
        <div
          className="rounded-2xl p-4 flex items-center justify-between"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          <div>
            <p className="font-semibold text-[15px]" style={{ color: 'var(--ink)' }}>
              Full Price List
            </p>
            <p className="text-[13px] mt-0.5" style={{ color: 'var(--muted)' }}>
              Hair · Beauty · Nails · Makeup
            </p>
          </div>
          <button
            onClick={() => onTabChange('pricelist')}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-semibold text-[13px] transition-all active:scale-95"
            style={{
              background: 'var(--accent-dim)',
              border: '1px solid var(--border-strong)',
              color: 'var(--accent)',
              minHeight: '44px',
            }}
          >
            View USDC →
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────
          FOOTER
      ───────────────────────────────────────────── */}
      <footer
        className="px-4 py-6 text-center app-container w-full"
        style={{ borderTop: '1px solid var(--border)' }}
      >
        <p
          className="font-bold text-base"
          style={{ fontFamily: 'Georgia, serif', color: 'var(--accent)' }}
        >
          Unisex Hub
        </p>
        <p className="text-[13px] mt-1" style={{ color: 'var(--muted)' }}>
          Since 1995 · Premium Salon for Everyone
        </p>
        <p className="text-[13px] mt-3" style={{ color: 'var(--subtle)' }}>
          Payments powered by USDC on Arc Testnet · Chain ID 5042002
        </p>
      </footer>
    </div>
  )
}
