/**
 * MerchantFeedback: private list of Help & Feedback reports for the shop owner.
 * Reports are saved in the database whether or not email works. The server returns them
 * only to the owner wallet.
 */
import { useState } from 'react'
import { toast } from 'sonner'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { formatIst } from '@/shared/schedule'

interface Report {
  id: string
  category: 'bug' | 'payment' | 'booking' | 'suggestion'
  title: string
  description: string
  steps: string | null
  expected: string | null
  actual: string | null
  replyEmail: string | null
  bookingRef: string | null
  wallet: string | null
  tech: Record<string, string>
  status: 'new' | 'read' | 'resolved'
  emailStatus: 'not_attempted' | 'not_configured' | 'sent' | 'failed'
  emailError: string | null
  createdAt: string
}

const LABEL: Record<Report['category'], string> = { bug: 'Bug report', payment: 'Payment issue', booking: 'Booking issue', suggestion: 'Suggestion' }
const EMAIL: Record<Report['emailStatus'], string> = {
  sent: 'Emailed to admin',
  failed: 'Email failed (saved here)',
  not_configured: 'Email not set up (saved here)',
  not_attempted: 'Not emailed',
}
const card = { background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' } as const

function Field({ k, v }: { k: string; v: string | null }) {
  if (!v) return null
  return (
    <div className="text-[13px]">
      <span style={{ color: 'var(--muted)' }}>{k}</span>
      <p className="whitespace-pre-wrap break-words" style={{ color: 'var(--ink)' }}>{v}</p>
    </div>
  )
}

export function MerchantFeedback() {
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const data = useQuery({
    queryKey: ['merchant', 'feedback'],
    queryFn: () => api<{ reports: Report[]; newCount: number }>('/api/merchant/feedback'),
    refetchInterval: 30_000,
  })

  const setStatus = async (r: Report, status: Report['status']) => {
    setBusy(`${r.id}:${status}`)
    try {
      await api(`/api/merchant/feedback/${r.id}/status`, { method: 'POST', body: { status } })
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not update the report.')
    } finally {
      setBusy(null)
      void qc.invalidateQueries({ queryKey: ['merchant', 'feedback'] })
    }
  }

  const reports = data.data?.reports ?? []
  return (
    <section aria-labelledby="fb-h" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 id="fb-h" className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>Feedback reports</h3>
        <span className="tabular-nums text-[14px] font-bold px-3 py-0.5 rounded-full" style={{ background: 'rgba(230,193,104,0.15)', color: 'var(--accent)' }}>
          {data.data?.newCount ?? 0} new
        </span>
      </div>
      <p className="text-[12px]" style={{ color: 'var(--subtle)' }}>Private to the shop owner. Reports are stored securely even when email is not set up. Names, emails and wallets are only what the customer typed or chose to share.</p>
      {data.isLoading && <p className="text-[14px] flex items-center gap-2" style={{ color: 'var(--muted)' }}><Loader2 className="size-4 animate-spin" /> Loading…</p>}
      {data.isError && <p className="text-[14px]" style={{ color: 'var(--danger)' }}>Could not load reports. {(data.error).message}</p>}
      {!data.isLoading && !data.isError && reports.length === 0 && <p className="text-[14px]" style={{ color: 'var(--subtle)' }}>No reports yet.</p>}
      {reports.map(r => (
        <article key={r.id} className="rounded-2xl p-4 flex flex-col gap-2" style={{ ...card, border: r.status === 'new' ? '1px solid var(--border-strong)' : card.border }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>{LABEL[r.category]}</span>
            <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full" style={{ background: r.status === 'new' ? 'rgba(230,193,104,0.15)' : 'var(--surface-strong)', color: r.status === 'new' ? 'var(--accent)' : 'var(--muted)' }}>{r.status}</span>
          </div>
          <p className="display text-[16px] font-bold break-words" style={{ color: 'var(--ink)' }}>{r.title}</p>
          <Field k="Description" v={r.description} />
          <Field k="Steps to reproduce" v={r.steps} />
          <Field k="Expected" v={r.expected} />
          <Field k="Actual" v={r.actual} />
          <Field k="Reply email (typed by the customer)" v={r.replyEmail} />
          <Field k="Booking reference (typed by the customer)" v={r.bookingRef} />
          <Field k="Wallet (shared by the customer)" v={r.wallet} />
          <p className="text-[12px]" style={{ color: 'var(--subtle)' }}>
            {r.tech.page ? `Page ${r.tech.page} · ` : ''}{r.tech.browser ?? ''} · {r.tech.device ?? ''} · v{r.tech.appVersion ?? '?'} · {r.tech.language ?? ''}
          </p>
          <p className="text-[12px]" style={{ color: 'var(--subtle)' }}><span className="mono">{r.id}</span> · {formatIst(r.createdAt)} · {EMAIL[r.emailStatus]}</p>
          {r.emailError && r.emailStatus !== 'sent' && (
            <p className="text-[12px] break-words rounded-lg px-2 py-1.5" style={{ background: 'rgba(224,107,107,0.1)', color: 'var(--ink-2)' }}>
              <b>Email provider said (exact):</b> {r.emailError}
              {/verif|own email|testing emails|domain/i.test(r.emailError) && ' A verified sending domain is required to email other addresses.'}
            </p>
          )}
          <div className="flex gap-2 pt-1">
            {(['read', 'resolved'] as const).filter(st => st !== r.status).map(st => (
              <button
                key={st}
                onClick={() => void setStatus(r, st)}
                disabled={busy !== null}
                className="flex-1 rounded-xl text-[14px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                style={{ minHeight: '44px', background: 'var(--surface)', border: '1px solid var(--border-strong)', color: 'var(--ink)' }}
              >
                {busy === `${r.id}:${st}` && <Loader2 className="size-4 animate-spin" />} Mark {st}
              </button>
            ))}
          </div>
        </article>
      ))}
    </section>
  )
}
