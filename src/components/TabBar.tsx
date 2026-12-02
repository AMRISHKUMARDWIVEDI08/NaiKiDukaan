/**
 * TabBar — floating dark-glass dock: Home, Services, Bookings, Treasury, Cart, Profile.
 */
import { useLang } from '@/lib/langContext'

interface Props {
  activeTab: string
  cartCount: number
  onTabChange: (tab: string) => void
}

const TABS = [
  { id: 'home',      label: 'Home',      icon: HomeIcon      , color: '#FFB547' },
  { id: 'services',  label: 'Services',  icon: ScissorsIcon  , color: '#FF7A9A' },
  { id: 'bookings',  label: 'Bookings',   icon: TicketIcon   , color: '#5CC8FF' },
  { id: 'treasury',  label: 'Treasury',  icon: TreasuryIcon  , color: '#F0CF70' },
  { id: 'cart',      label: 'Cart',      icon: CartIcon      , color: '#4ADE80' },
  { id: 'profile',   label: 'Profile',   icon: ProfileIcon   , color: '#C7A4FF' },
]

function HomeIcon({ active }: { active: boolean; count?: number }) {
  return (
    <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3 8.5L10 3l7 5.5V17a1 1 0 01-1 1H4a1 1 0 01-1-1V8.5z"
        stroke={active ? '#FBF5E6' : 'currentColor'} strokeWidth="1.6" strokeLinejoin="round" fill={active ? 'rgba(230,193,104,0.14)' : 'none'} />
      <path d="M8 18v-5h4v5" stroke={active ? '#FBF5E6' : 'currentColor'} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}
function ScissorsIcon({ active }: { active: boolean; count?: number }) {
  const c = active ? '#FBF5E6' : 'currentColor'
  return (
    <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="5.5" cy="5.5" r="2.5" stroke={c} strokeWidth="1.5" />
      <circle cx="5.5" cy="14.5" r="2.5" stroke={c} strokeWidth="1.5" />
      <line x1="7.5" y1="6.5" x2="16" y2="14" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="7.5" y1="13.5" x2="16" y2="6" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
function TicketIcon({ active }: { active: boolean; count?: number }) {
  const c = active ? '#FBF5E6' : 'currentColor'
  return (
    <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3 6.5A1.5 1.5 0 014.5 5h11A1.5 1.5 0 0117 6.5V8a2 2 0 000 4v1.5a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 013 13.5V12a2 2 0 000-4V6.5z"
        stroke={c} strokeWidth="1.5" strokeLinejoin="round" fill={active ? 'rgba(230,193,104,0.14)' : 'none'} />
      <path d="M12 5.5v9" stroke={c} strokeWidth="1.3" strokeDasharray="1.6 1.8" strokeLinecap="round" />
    </svg>
  )
}
function CartIcon({ active, count }: { active: boolean; count: number }) {
  const c = active ? '#FBF5E6' : 'currentColor'
  return (
    <div className="relative">
      <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M3 4h2l2.5 9h7l2-6H6" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="8.5" cy="15.5" r="1.5" fill={c} />
        <circle cx="13.5" cy="15.5" r="1.5" fill={c} />
      </svg>
      {count > 0 && (
        <span
          className="absolute -top-2 -right-2 flex items-center justify-center rounded-full text-[10px] font-bold"
          style={{ width: '16px', height: '16px', background: '#FBF5E6', color: '#06130E', lineHeight: 1 }}
          aria-label={`${count} items in cart`}
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </div>
  )
}
function TreasuryIcon({ active }: { active: boolean; count?: number }) {
  const c = active ? '#FBF5E6' : 'currentColor'
  return (
    <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M2.8 7.6L10 3l7.2 4.6z" stroke={c} strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M5 9.5v5M8.3 9.5v5M11.7 9.5v5M15 9.5v5" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M3 17h14" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
function ProfileIcon({ active }: { active: boolean; count?: number }) {
  const c = active ? '#FBF5E6' : 'currentColor'
  return (
    <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="7" r="3" stroke={c} strokeWidth="1.5" />
      <path d="M4 17c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export function TabBar({ activeTab, cartCount, onTabChange }: Props) {
  const { t } = useLang()
  return (
    <nav
      className="fixed left-0 right-0 z-40 flex justify-center px-3 pointer-events-none"
      style={{ bottom: 'max(12px, env(safe-area-inset-bottom, 0px))' }}
      aria-label="Main navigation"
    >
      <div
        className="pointer-events-auto flex items-center justify-between gap-0.5 w-full p-1"
        style={{
          maxWidth: '520px',
          background: 'linear-gradient(180deg, rgba(20,84,60,0.94) 0%, rgba(6,19,14,0.94) 100%)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          border: '1.5px solid var(--border-strong)',
          borderRadius: '28px',
          boxShadow: '0 18px 48px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,238,176,0.30), 0 0 24px rgba(230,193,104,0.14)',
        }}
      >
        {TABS.map(tab => {
          const active = activeTab === tab.id
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className="raised-press relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1"
              style={{
                minHeight: '60px',
                minWidth: '44px',
                borderRadius: '22px',
                background: active
                  ? 'linear-gradient(180deg, #12A874 0%, #085640 100%)'
                  : 'linear-gradient(180deg, #226048 0%, #0F2F24 100%)',
                border: active ? '1.5px solid #F0CF70' : '1px solid rgba(230,193,104,0.30)',
                boxShadow: active
                  ? 'var(--glow-active), inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -3px 6px rgba(0,0,0,0.35)'
                  : 'inset 0 1px 0 rgba(255,238,176,0.25), inset 0 -3px 6px rgba(0,0,0,0.45), 0 3px 0 #04100B, 0 6px 8px rgba(0,0,0,0.5)',
              }}
              aria-label={t(`nav.${tab.id}` as 'nav.home')}
              aria-current={active ? 'page' : undefined}
            >
              <div style={{ color: active ? '#FBF5E6' : tab.color, filter: active ? 'drop-shadow(0 0 5px rgba(255,243,184,0.7))' : 'drop-shadow(0 1px 1px rgba(0,0,0,0.6))' }}>
                {tab.id === 'cart'
                  ? <CartIcon active={active} count={cartCount} />
                  : <Icon active={active} count={0} />
                }
              </div>
              <span
                className="line-clamp-2 max-w-full text-center text-[10px] font-semibold leading-[1.1] [overflow-wrap:anywhere]"
                style={{ color: active ? '#FBF5E6' : '#E9DFC0', textShadow: '0 1px 1px rgba(0,0,0,0.6)' }}
              >
                {t(`nav.${tab.id}` as 'nav.home')}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
