/**
 * PieChart: interactive donut. Tap/hover a slice or a legend row to read its
 * exact value. Pure SVG, no chart library.
 */
import { useState } from 'react'

export interface Slice {
  label: string
  value: number
  color: string
  detail?: string
}

interface Props {
  slices: Slice[]
  title: string
  format: (v: number) => string
  emptyText: string
}

const R = 42
const C = 2 * Math.PI * R

export function PieChart({ slices, title, format, emptyText }: Props) {
  const [active, setActive] = useState<number | null>(null)
  const total = slices.reduce((s, x) => s + x.value, 0)

  if (total <= 0) {
    return (
      <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}>
        <h3 className="display font-bold text-base mb-2" style={{ color: 'var(--ink)' }}>{title}</h3>
        <p className="text-[14px]" style={{ color: 'var(--muted)' }}>{emptyText}</p>
      </div>
    )
  }

  const arcs = slices.map((s, i) => {
    const before = slices.slice(0, i).reduce((acc, x) => acc + x.value, 0)
    return { ...s, i, len: (s.value / total) * C, offset: (before / total) * C }
  })
  const shown = active !== null ? slices[active] : null

  return (
    <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}>
      <h3 className="display font-bold text-base mb-3" style={{ color: 'var(--ink)' }}>{title}</h3>
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <svg viewBox="0 0 100 100" width="170" height="170" role="img" aria-label={title} className="shrink-0">
          <g transform="rotate(-90 50 50)">
            {arcs.map(a => (
              <circle
                key={a.label}
                cx="50" cy="50" r={R}
                fill="none"
                stroke={a.color}
                strokeWidth={active === a.i ? 17 : 13}
                strokeDasharray={`${Math.max(a.len - 0.6, 0)} ${C}`}
                strokeDashoffset={-a.offset}
                style={{ cursor: 'pointer', transition: 'stroke-width 120ms', opacity: active === null || active === a.i ? 1 : 0.45 }}
                onMouseEnter={() => setActive(a.i)}
                onMouseLeave={() => setActive(null)}
                onClick={() => setActive(active === a.i ? null : a.i)}
              />
            ))}
          </g>
          <text x="50" y="47" textAnchor="middle" fontSize="6" fill="#D8CDAE">{shown ? shown.label : 'Total'}</text>
          <text x="50" y="58" textAnchor="middle" fontSize="8" fontWeight="700" fill="#FBF5E6">
            {format(shown ? shown.value : total)}
          </text>
          {shown && (
            <text x="50" y="67" textAnchor="middle" fontSize="5.5" fill="#D8CDAE">
              {Math.round((shown.value / total) * 100)}%
            </text>
          )}
        </svg>
        <ul className="w-full flex flex-col gap-1.5">
          {slices.map((s, i) => (
            <li key={s.label}>
              <button
                type="button"
                onClick={() => setActive(active === i ? null : i)}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                aria-pressed={active === i}
                className="w-full flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-left"
                style={{
                  minHeight: '44px',
                  background: active === i ? 'var(--surface-strong)' : 'transparent',
                  border: '1px solid ' + (active === i ? 'var(--border-strong)' : 'transparent'),
                }}
              >
                <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>{s.label}</span>
                  {s.detail && <span className="block text-[12px]" style={{ color: 'var(--muted)' }}>{s.detail}</span>}
                </span>
                <span className="text-[14px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>{format(s.value)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
