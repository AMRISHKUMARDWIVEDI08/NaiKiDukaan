/**
 * ServiceCard — shared vertical card (Home featured + Services grid).
 * 4:3 image box, name, and a footer with the USDC price next to a compact
 * "+ Add" button that becomes "- n +" once the service is in the cart.
 * The image and name open the detail page; the footer only edits the cart.
 */
import { useLang } from '@/lib/langContext'
import type { Service } from '@/types'

interface Props {
  service: Service
  qty: number
  onOpen: (s: Service) => void
  onAdd: (s: Service) => void
  onChangeQty: (id: string, delta: number) => void
}

export function ServiceCard({ service, qty, onOpen, onAdd, onChangeQty }: Props) {
  const { t, svcName } = useLang()
  const name = svcName(service)

  return (
    <div
      className="flex flex-col w-full rounded-2xl overflow-hidden"
      style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
    >
      <button
        onClick={() => onOpen(service)}
        className="flex-1 text-left transition-all active:scale-[0.99]"
        aria-label={`${name} – $${service.price} USDC`}
      >
        {/* 4:3 image box */}
        <div
          className="w-full overflow-hidden"
          style={{ aspectRatio: '4 / 3', background: 'linear-gradient(135deg,#1B1F27,#0B0D10)' }}
        >
          <img
            src={service.image}
            alt={name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
            onError={e => { (e.currentTarget).style.opacity = '0' }}
          />
        </div>
        <p
          className="px-3 pt-3 font-semibold text-[15px] leading-snug line-clamp-2"
          style={{ color: 'var(--ink)', minHeight: 'calc(2.75em + 0.75rem)' }}
        >
          {name}
        </p>
      </button>

      {/* Footer: price + add / stepper (fixed height keeps cards aligned) */}
      <div
        className="flex items-center justify-between gap-1.5 px-2.5 pb-2.5 pt-1.5"
        style={{ minHeight: '60px' }}
      >
        <div className="min-w-0 leading-tight">
          <span className="display font-bold text-base tabular-nums" style={{ color: 'var(--accent)' }}>
            ${service.price}
          </span>
          <span className="block text-[12px]" style={{ color: 'var(--subtle)' }}>USDC</span>
        </div>

        {qty === 0 ? (
          <button
            onClick={() => onAdd(service)}
            className="shrink-0 rounded-xl px-3 font-bold text-[14px] transition-all active:scale-95"
            style={{ minHeight: '44px', background: 'var(--platinum-gradient)', color: '#0B0D10' }}
            aria-label={`${t('add.add')}: ${name}`}
          >
            + {t('add.add')}
          </button>
        ) : (
          <div
            className="shrink-0 flex items-center rounded-xl"
            style={{ height: '44px', border: '1px solid var(--border-strong)', background: 'var(--accent-dim)' }}
            role="group"
            aria-label={name}
          >
            <button
              onClick={() => onChangeQty(service.id, -1)}
              className="flex items-center justify-center font-bold text-lg active:scale-90 transition-all"
              style={{ width: '34px', height: '44px', color: 'var(--ink)' }}
              aria-label={`− ${name}`}
            >
              −
            </button>
            <span
              className="text-center text-[15px] font-bold tabular-nums"
              style={{ minWidth: '18px', color: 'var(--ink)' }}
              aria-live="polite"
            >
              {qty}
            </span>
            <button
              onClick={() => onChangeQty(service.id, 1)}
              className="flex items-center justify-center font-bold text-lg active:scale-90 transition-all"
              style={{ width: '34px', height: '44px', color: 'var(--ink)' }}
              aria-label={`+ ${name}`}
            >
              +
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
