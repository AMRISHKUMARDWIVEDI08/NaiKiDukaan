/**
 * VolumeChart: daily business volume as grouped bars (inflow vs outflow) with a
 * volume line. Tap or hover a day to read exact numbers. Pure SVG.
 */
import { useState } from 'react'
import type { DayPoint } from '@/lib/treasury'

interface Props {
  series: DayPoint[]
  title: string
  inLabel: string
  outLabel: string
  volumeLabel: string
  emptyText: string
}

const W = 340
const H = 190
const PAD = { l: 38, r: 10, t: 14, b: 30 }
const usd = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function VolumeChart({ series, title, inLabel, outLabel, volumeLabel, emptyText }: Props) {
  const [active, setActive] = useState<number | null>(null)

  if (series.length === 0) {
    return (
      <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}>
        <h3 className="display font-bold text-base mb-2" style={{ color: 'var(--ink)' }}>{title}</h3>
        <p className="text-[14px]" style={{ color: 'var(--muted)' }}>{emptyText}</p>
      </div>
    )
  }

  const max = Math.max(...series.map(p => Math.max(p.inflow, p.outflow, p.inflow + p.outflow)), 0.01)
  const innerW = W - PAD.l - PAD.r
  const innerH = H - PAD.t - PAD.b
  const slot = innerW / series.length
  const barW = Math.min(slot * 0.34, 18)
  const y = (v: number) => PAD.t + innerH - (v / max) * innerH
  const ticks = [0, 0.5, 1].map(f => f * max)
  const line = series.map((p, i) => `${PAD.l + slot * i + slot / 2},${y(p.inflow + p.outflow)}`).join(' ')
  const sel = active !== null ? series[active] : null

  return (
    <div className="rounded-2xl p-4" style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}>
      <h3 className="display font-bold text-base mb-3" style={{ color: 'var(--ink)' }}>{title}</h3>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={title}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="rgba(230,193,104,0.12)" />
            <text x={PAD.l - 6} y={y(t) + 3} textAnchor="end" fontSize="9" fill="#D8CDAE">{usd(t)}</text>
          </g>
        ))}
        {series.map((p, i) => {
          const cx = PAD.l + slot * i + slot / 2
          const on = active === i
          return (
            <g
              key={p.day}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onClick={() => setActive(on ? null : i)}
            >
              <rect x={cx - slot / 2} y={PAD.t} width={slot} height={innerH} fill={on ? 'rgba(230,193,104,0.07)' : 'transparent'} />
              <rect x={cx - barW - 1} y={y(p.inflow)} width={barW} height={Math.max(PAD.t + innerH - y(p.inflow), 0)} rx="2" fill="#E8C766" />
              <rect x={cx + 1} y={y(p.outflow)} width={barW} height={Math.max(PAD.t + innerH - y(p.outflow), 0)} rx="2" fill="#E0242B" />
              <text x={cx} y={H - 12} textAnchor="middle" fontSize="9" fill={on ? '#FBF5E6' : '#D8CDAE'}>{p.day.slice(5)}</text>
            </g>
          )
        })}
        <polyline points={line} fill="none" stroke="#FBF5E6" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" opacity="0.85" />
        {series.map((p, i) => (
          <circle key={p.day} cx={PAD.l + slot * i + slot / 2} cy={y(p.inflow + p.outflow)} r={active === i ? 3.6 : 2.4} fill="#FBF5E6" />
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]" style={{ color: 'var(--muted)' }}>
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: '#E8C766' }} />{inLabel}</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: '#E0242B' }} />{outLabel}</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4" style={{ background: '#FBF5E6' }} />{volumeLabel}</span>
      </div>
      <p className="mt-2 min-h-[2.6em] text-[14px] tabular-nums" style={{ color: 'var(--ink)' }} aria-live="polite">
        {sel
          ? `${sel.day}: ${inLabel} ${usd(sel.inflow)} · ${outLabel} ${usd(sel.outflow)} · ${volumeLabel} ${usd(sel.inflow + sel.outflow)}`
          : ''}
      </p>
    </div>
  )
}
