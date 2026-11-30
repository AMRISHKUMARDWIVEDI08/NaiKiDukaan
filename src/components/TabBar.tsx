/**
 * TabBar — floating dark-glass dock: Home, Services, Price List, Cart, Profile.
 */
import { useLang } from '@/lib/langContext'

interface Props {
  activeTab: string
  cartCount: number
  onTabChange: (tab: string) => void
}

const TABS = [
  { id: 'home',      label: 'Home',      icon: HomeIcon      },
  { id: 'services',  label: 'Services',  icon: ScissorsIcon  },
  { id: 'pricelist', label: 'Price List', icon: ListIcon     },
  { id: 'cart',      label: 'Cart',      icon: CartIcon      },
  { id: 'profile',   label: 'Profile',   icon: ProfileIcon   },
]

function HomeIcon({ active }: { active: boolean; count?: number }) {
  return (
    <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3 8.5L10 3l7 5.5V17a1 1 0 01-1 1H4a1 1 0 01-1-1V8.5z"
        stroke={active ? '#F8FAFC' : 'currentColor'} strokeWidth="1.6" strokeLinejoin="round" fill={active ? 'rgba(226,232,240,0.14)' : 'none'} />
      <path d="M8 18v-5h4v5" stroke={active ? '#F8FAFC' : 'currentColor'} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}
function ScissorsIcon({ active }: { active: boolean; count?: number }) {
  const c = active ? '#F8FAFC' : 'currentColor'
  return (
    <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="5.5" cy="5.5" r="2.5" stroke={c} strokeWidth="1.5" />
      <circle cx="5.5" cy="14.5" r="2.5" stroke={c} strokeWidth="1.5" />
      <line x1="7.5" y1="6.5" x2="16" y2="14" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
      <line x1="7.5" y1="13.5" x2="16" y2="6" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
function ListIcon({ active }: { active: boolean; count?: number }) {
  const c = active ? '#F8FAFC' : 'currentColor'
  return (
    <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="14" height="12" rx="2" stroke={c} strokeWidth="1.5" />
      <line x1="7" y1="8" x2="13" y2="8" stroke={c} strokeWidth="1.3" strokeLinecap="round" />
      <line x1="7" y1="11" x2="13" y2="11" stroke={c} strokeWidth="1.3" strokeLinecap="round" />
      <line x1="7" y1="14" x2="10" y2="14" stroke={c} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}
function CartIcon({ active, count }: { active: boolean; count: number }) {
  const c = active ? '#F8FAFC' : 'currentColor'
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
          style={{ width: '16px', height: '16px', background: '#F8FAFC', color: '#0B0D10', lineHeight: 1 }}
          aria-label={`${count} items in cart`}
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </div>
  )
}
function ProfileIcon({ active }: { active: boolean; count?: number }) {
  const c = active ? '#F8FAFC' : 'currentColor'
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
        className="pointer-events-auto flex items-center justify-between gap-1 w-full p-1.5"
        style={{
          maxWidth: '520px',
          background: 'rgba(20,23,29,0.78)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          border: '1px solid rgba(226,232,240,0.18)',
          borderRadius: '28px',
          boxShadow: '0 18px 48px rgba(0,0,0,0.55), inset 0 1px 0 rgba(248,250,252,0.08)',
        }}
      >
        {TABS.map(tab => {
          const active = activeTab === tab.id
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className="relative flex flex-1 flex-col items-center justify-center gap-1 transition-all active:scale-95"
              style={{
                minHeight: '60px',
                minWidth: '48px',
                borderRadius: '22px',
                background: active ? 'rgba(226,232,240,0.10)' : 'transparent',
                border: active ? '1px solid rgba(226,232,240,0.28)' : '1px solid transparent',
                boxShadow: active ? 'inset 0 1px 0 rgba(248,250,252,0.12)' : 'none',
              }}
              aria-label={t(`nav.${tab.id}` as 'nav.home')}
              aria-current={active ? 'page' : undefined}
            >
              <div style={{ color: active ? '#F8FAFC' : '#94A3B8' }}>
                {tab.id === 'cart'
                  ? <CartIcon active={active} count={cartCount} />
                  : <Icon active={active} count={0} />
                }
              </div>
              <span
                className="text-xs font-semibold leading-none"
                style={{ color: active ? '#F8FAFC' : '#94A3B8' }}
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
