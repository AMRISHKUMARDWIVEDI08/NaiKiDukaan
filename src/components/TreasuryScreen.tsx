/**
 * TreasuryScreen: live shop finances from public Arc Testnet data.
 * Balance = real ERC-20 balanceOf for the shop wallet + the treasury contract.
 * History / analytics = USDC transfers from the Arc explorer API.
 * A failed read shows an error, never a made-up zero.
 */
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useLang } from '@/lib/langContext'
import { USDC_SERVICES } from '@/data/services'
import {
  SHOP_WALLET_ADDRESS, TREASURY_CONTRACT_ADDRESS, addressUrl, txUrl,
  amountBreakdown, computeStats, dailySeries, fetchBalances, fetchTransfers,
  fmtUsdc, shortAddr, type Transfer,
} from '@/lib/treasury'
import { PieChart, type Slice } from './PieChart'
import { VolumeChart } from './VolumeChart'

const PALETTE = ['#E8C766', '#E0242B', '#E6C168', '#B8862B', '#D8CDAE', '#8A0D14', '#F3D27A', '#B7AB87']
const card = { background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' } as const
const usd = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl p-3.5" style={card}>
      <p className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: 'var(--subtle)' }}>{label}</p>
      <p className="display mt-1 text-xl font-bold tabular-nums break-words" style={{ color: 'var(--ink)' }}>{value}</p>
    </div>
  )
}

export function TreasuryScreen() {
  const { t, svcName } = useLang()
  const [shown, setShown] = useState(15)

  const balances = useQuery({ queryKey: ['treasury-balances'], queryFn: fetchBalances, refetchInterval: 15_000 })
  const transfers = useQuery({ queryKey: ['treasury-transfers'], queryFn: fetchTransfers, refetchInterval: 45_000 })
  const items: Transfer[] = useMemo(() => transfers.data?.items ?? [], [transfers.data])

  const stats = useMemo(() => computeStats(items), [items])
  const series = useMemo(() => dailySeries(items), [items])

  const flowSlices: Slice[] = useMemo(() => [
    { label: t('tr.m.inflow'), value: Number(stats.inflow) / 1e6, color: PALETTE[0] },
    { label: t('tr.m.outflow'), value: Number(stats.outflow) / 1e6, color: PALETTE[1] },
  ].filter(s => s.value > 0), [stats, t])

  const serviceSlices: Slice[] = useMemo(() => {
    const groups = amountBreakdown(items)
    const label = (g: (typeof groups)[number]) => {
      const names = g.serviceIds
        .map(id => USDC_SERVICES.find(s => s.id === id))
        .filter((s): s is NonNullable<typeof s> => !!s)
        .map(s => svcName(s).split(' / ')[0])
      return names.length ? names.join(' / ') : `${t('tr.other')} ${usd(Number(g.amount) / 1e6)}`
    }
    const top = groups.slice(0, 7).map((g, i) => ({
      label: label(g), value: g.value, color: PALETTE[i % PALETTE.length], detail: `${g.count} × ${usd(Number(g.amount) / 1e6)}`,
    }))
    const rest = groups.slice(7)
    if (rest.length) top.push({ label: t('tr.other'), value: rest.reduce((s, g) => s + g.value, 0), color: PALETTE[7], detail: `${rest.reduce((s, g) => s + g.count, 0)} ×` })
    return top
  }, [items, svcName, t])

  const copy = async () => {
    try { await navigator.clipboard.writeText(TREASURY_CONTRACT_ADDRESS); toast.success(t('qr.copied')) }
    catch { toast.error(t('qr.copyFail')) }
  }
  const refreshAll = () => { void balances.refetch(); void transfers.refetch() }
  const busy = balances.isFetching || transfers.isFetching

  return (
    <div className="app-container px-4 md:px-8 pt-5 pb-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="display text-2xl font-bold" style={{ color: 'var(--ink)' }}>{t('nav.treasury')}</h2>
          <p className="text-[13px]" style={{ color: 'var(--muted)' }}>{t('tr.public')}</p>
        </div>
        <button
          type="button" onClick={refreshAll} disabled={busy}
          className="rounded-xl px-4 text-[14px] font-semibold disabled:opacity-60"
          style={{ minHeight: '44px', ...card, color: 'var(--ink)' }}
        >
          {busy ? '…' : '↻'} {t('tr.refresh')}
        </button>
      </div>

      {/* Total balance */}
      <section className="rounded-3xl p-5" style={{ background: 'linear-gradient(160deg,#1A5A42,#0E2A20)', border: '1.5px solid var(--border-strong)', boxShadow: 'var(--shadow-raised)' }} aria-live="polite">
        <p className="text-[13px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{t('tr.total')}</p>
        {balances.isError ? (
          <div className="mt-2">
            <p className="text-lg font-bold" style={{ color: '#f87171' }}>{t('bal.unavailable')}</p>
            <p className="text-[13px] mt-1" style={{ color: 'var(--muted)' }}>{(balances.error).message}</p>
            <button type="button" onClick={() => void balances.refetch()} className="mt-3 rounded-xl px-4 text-[14px] font-semibold" style={{ minHeight: '44px', ...card, color: 'var(--ink)' }}>
              {t('tr.retry')}
            </button>
          </div>
        ) : balances.data ? (
          <>
            <p className="display mt-1 font-bold tabular-nums" style={{ fontSize: 'clamp(2.4rem, 11vw, 3.6rem)', lineHeight: 1.05 }}>
              <span style={{ background: 'var(--gold-gradient)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent', filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.65))' }}>${fmtUsdc(balances.data.total)}</span> <span className="text-lg font-semibold" style={{ color: 'var(--muted)' }}>USDC</span>
            </p>
            <p className="mt-1 text-[13px]" style={{ color: 'var(--subtle)' }}>
              {t('tr.live')} · {new Date(balances.dataUpdatedAt).toLocaleTimeString()}
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {[
                { label: t('tr.wallet'), addr: SHOP_WALLET_ADDRESS, val: balances.data.wallet },
                { label: t('tr.contract'), addr: TREASURY_CONTRACT_ADDRESS, val: balances.data.contract },
              ].map(r => (
                <a key={r.label} href={addressUrl(r.addr)} target="_blank" rel="noopener noreferrer"
                   className="rounded-xl px-3 py-2.5 block" style={{ ...card, minHeight: '44px' }}>
                  <span className="block text-[12px]" style={{ color: 'var(--subtle)' }}>{r.label} · {shortAddr(r.addr)} ↗</span>
                  <span className="block text-base font-bold tabular-nums" style={{ color: 'var(--ink)' }}>${fmtUsdc(r.val)}</span>
                </a>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-3 h-12 w-3/4 animate-pulse rounded-xl" style={{ background: 'var(--surface-strong)' }} />
        )}
      </section>

      {/* Contract */}
      <section className="rounded-2xl p-4 flex flex-col gap-2" style={card}>
        <p className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: 'var(--subtle)' }}>{t('tr.contract')}</p>
        <p className="display text-lg font-bold" style={{ color: 'var(--ink)' }}>NaiKiDukaanTreasury</p>
        <p className="font-mono text-[12.5px] break-all [text-wrap:balance]" style={{ color: 'var(--muted)' }}>{TREASURY_CONTRACT_ADDRESS}</p>
        <div className="flex flex-wrap gap-2 mt-1">
          <a href={addressUrl(TREASURY_CONTRACT_ADDRESS)} target="_blank" rel="noopener noreferrer"
             className="rounded-xl px-4 text-[14px] font-bold inline-flex items-center"
             style={{ minHeight: '44px', background: 'var(--platinum-gradient)', color: '#06130E', boxShadow: 'var(--shadow-raised-gold)' }}>
            {t('tr.viewContract')} ↗
          </a>
          <button type="button" onClick={() => void copy()} className="rounded-xl px-4 text-[14px] font-semibold"
                  style={{ minHeight: '44px', ...card, color: 'var(--ink)' }}>
            {t('qr.copy')} ⧉
          </button>
        </div>
      </section>

      {transfers.isError && (
        <div className="rounded-2xl p-4" style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.35)' }}>
          <p className="text-[14px] font-semibold" style={{ color: '#f87171' }}>{(transfers.error).message}</p>
          <button type="button" onClick={() => void transfers.refetch()} className="mt-2 rounded-xl px-4 text-[14px] font-semibold" style={{ minHeight: '44px', ...card, color: 'var(--ink)' }}>{t('tr.retry')}</button>
        </div>
      )}
      {transfers.data && !transfers.data.complete && (
        <p className="text-[13px] rounded-xl px-3 py-2" style={{ color: 'var(--muted)', ...card }}>{t('tr.partial')}</p>
      )}

      {/* Metrics */}
      <section aria-label="Metrics" className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Metric label={t('tr.m.customers')} value={String(stats.customers)} />
        <Metric label={t('tr.m.inflow')} value={`$${fmtUsdc(stats.inflow)}`} />
        <Metric label={t('tr.m.outflow')} value={`$${fmtUsdc(stats.outflow)}`} />
        <Metric label={t('tr.m.volume')} value={`$${fmtUsdc(stats.volume)}`} />
        <Metric label={t('tr.m.avg')} value={`$${fmtUsdc(stats.avgOrder)}`} />
        <Metric label={t('tr.m.net')} value={`${stats.net < 0n ? '-' : ''}$${fmtUsdc(stats.net < 0n ? -stats.net : stats.net)}`} />
      </section>
      <p className="text-[12.5px]" style={{ color: 'var(--subtle)' }}>{t('tr.defs')}</p>

      {/* Charts */}
      <div className="grid gap-4 md:grid-cols-2">
        <PieChart title={t('tr.chart.flow')} slices={flowSlices} format={usd} emptyText={t('tr.empty')} />
        <PieChart title={t('tr.chart.services')} slices={serviceSlices} format={usd} emptyText={t('tr.empty')} />
      </div>
      <VolumeChart
        title={t('tr.chart.volume')} series={series}
        inLabel={t('tr.m.inflow')} outLabel={t('tr.m.outflow')} volumeLabel={t('tr.m.volume')} emptyText={t('tr.empty')}
      />

      {/* History */}
      <section className="rounded-2xl p-4" style={card}>
        <h3 className="display font-bold text-base mb-3" style={{ color: 'var(--ink)' }}>{t('tr.history')}</h3>
        {transfers.isLoading ? (
          <div className="h-16 animate-pulse rounded-xl" style={{ background: 'var(--surface-strong)' }} />
        ) : items.length === 0 ? (
          <p className="text-[14px]" style={{ color: 'var(--muted)' }}>{t('tr.empty')}</p>
        ) : (
          <>
            <ul className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
              {items.slice(0, shown).map(x => {
                const dirLabel = x.direction === 'in' ? t('tr.in') : x.direction === 'out' ? t('tr.out') : t('tr.internal')
                const color = x.direction === 'in' ? '#E8C766' : x.direction === 'out' ? '#E0242B' : '#D8CDAE'
                const other = x.direction === 'out' ? x.to : x.from
                return (
                  <li key={x.id} style={{ borderColor: 'var(--border)' }}>
                    <a href={txUrl(x.hash)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-3" style={{ minHeight: '56px' }}>
                      <span className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold" style={{ color: '#06130E', background: color }}>{dirLabel}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] tabular-nums" style={{ color: 'var(--ink)' }}>
                          {x.direction === 'out' ? t('tr.to') : t('tr.from')} {shortAddr(other)}
                        </span>
                        <span className="block text-[12px]" style={{ color: 'var(--muted)' }}>{new Date(x.timestamp).toLocaleString()} · {shortAddr(x.hash)} ↗</span>
                      </span>
                      <span className="shrink-0 text-[15px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                        {x.direction === 'out' ? '-' : x.direction === 'in' ? '+' : ''}${fmtUsdc(x.amount)}
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
            {shown < items.length && (
              <button type="button" onClick={() => setShown(n => n + 15)} className="mt-3 w-full rounded-xl text-[14px] font-semibold" style={{ minHeight: '44px', ...card, color: 'var(--ink)' }}>
                {t('tr.loadMore')} ({items.length - shown})
              </button>
            )}
          </>
        )}
      </section>
    </div>
  )
}
