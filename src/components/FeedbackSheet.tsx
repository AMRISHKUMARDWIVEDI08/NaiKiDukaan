/**
 * FeedbackSheet: the Help & Feedback form, in a mobile-friendly bottom sheet.
 * "Report sent" is shown only after the server confirms the email was delivered to the
 * email provider. If it fails, the error is shown and the text stays so nothing is lost.
 */
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Loader2, Lock, X } from 'lucide-react'
import { ApiError } from '@/lib/api'
import {
  FEEDBACK_CATEGORIES,
  closeFeedback,
  collectTech,
  sendFeedback,
  type FeedbackResult,
  useFeedbackSheet,
  type FeedbackCategory,
} from '@/lib/feedback'
import { useLang } from '@/lib/langContext'
import { useSession } from '@/lib/session'
import type { DictKey } from '@/lib/i18n'

const field = {
  background: 'linear-gradient(180deg, #0A2018 0%, #0E2A20 100%)',
  boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.55), 0 1px 0 rgba(255,238,176,0.18)',
  border: '1.5px solid rgba(230,193,104,0.55)',
  color: 'var(--ink)',
} as const

const CAT_KEY: Record<FeedbackCategory, DictKey> = {
  bug: 'help.cat.bug',
  payment: 'help.cat.payment',
  booking: 'help.cat.booking',
  suggestion: 'help.cat.suggestion',
}

function Form({ initial, page, onDone }: { initial: FeedbackCategory; page: string; onDone: () => void }) {
  const { t, lang } = useLang()
  const session = useSession()
  const [category, setCategory] = useState<FeedbackCategory>(initial)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [steps, setSteps] = useState('')
  const [expected, setExpected] = useState('')
  const [actual, setActual] = useState('')
  const [email, setEmail] = useState('')
  const [bookingRef, setBookingRef] = useState('')
  const [includeWallet, setIncludeWallet] = useState(false)
  const [website, setWebsite] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<FeedbackResult | null>(null)

  const valid = title.trim().length >= 3 && description.trim().length >= 10

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    setError(null)
    if (!valid) return
    setBusy(true)
    try {
      const r = await sendFeedback({
        category,
        title: title.trim(),
        description: description.trim(),
        steps: category === 'bug' ? steps.trim() : undefined,
        expected: category === 'bug' ? expected.trim() : undefined,
        actual: category === 'bug' ? actual.trim() : undefined,
        email: email.trim() || undefined,
        bookingRef: bookingRef.trim() || undefined,
        includeWallet: includeWallet && session.signedIn,
        website,
        tech: collectTech(page, lang),
      })
      // "saved" comes from the server only after the database confirmed it; email is reported separately
      if (r.saved === true) setResult(r)
      else setError('The report could not be confirmed as saved. Please try again.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send your report. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (result) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <CheckCircle2 className="size-12" style={{ color: 'var(--success)' }} aria-hidden="true" />
        <h3 className="display text-xl font-bold" style={{ color: 'var(--ink)' }} role="status">{t('help.sent')}</h3>
        <p className="text-[14px]" style={{ color: 'var(--muted)' }}>{t('help.sentBody')}</p>
        <p className="mono text-[16px] font-bold" style={{ color: 'var(--accent)' }}>{result.reportId}</p>
        <div className="w-full rounded-xl px-4 py-3 text-left flex flex-col gap-1" style={{ background: result.emailSent ? 'rgba(90,173,122,0.1)' : 'rgba(230,193,104,0.08)', border: `1px solid ${result.emailSent ? 'rgba(90,173,122,0.35)' : 'var(--border-strong)'}` }}>
          <p className="text-[14px] font-bold" style={{ color: result.emailSent ? 'var(--success)' : 'var(--accent)' }}>
            {result.emailSent ? t('help.emailSent') : t('help.emailNotSent')}
          </p>
          {!result.emailSent && <p className="text-[13px]" style={{ color: 'var(--ink-2)' }}>{t('help.emailWhy')}</p>}
          {!result.emailSent && result.emailError && (
            <p className="text-[12px] break-words" style={{ color: 'var(--muted)' }}>
              {t('help.emailProvider')}: &ldquo;{result.emailError}&rdquo;
            </p>
          )}
          {!result.emailSent && result.emailDomainRequired && <p className="text-[12px] font-semibold" style={{ color: 'var(--accent)' }}>{t('help.emailDomain')}</p>}
        </div>
        <button onClick={onDone} className="mt-2 w-full rounded-xl text-[15px] font-bold" style={{ minHeight: '52px', background: 'var(--platinum-gradient)', color: '#06130E' }}>
          {t('help.done')}
        </button>
      </div>
    )
  }

  const label = 'block text-[13px] font-semibold mb-1.5'
  const input = 'w-full rounded-xl px-4 py-3 text-[16px] outline-none'

  return (
    <form onSubmit={e => void submit(e)} noValidate className="flex flex-col gap-4">
      <fieldset>
        <legend className={label} style={{ color: 'var(--muted)' }}>{t('help.category')}</legend>
        <div className="grid grid-cols-2 gap-2" role="radiogroup">
          {FEEDBACK_CATEGORIES.map(c => {
            const on = c === category
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setCategory(c)}
                className="rounded-xl text-[14px] font-semibold px-2"
                style={{
                  minHeight: '48px',
                  background: on ? 'var(--platinum-gradient)' : 'var(--surface)',
                  color: on ? '#06130E' : 'var(--ink)',
                  border: on ? '1px solid transparent' : '1px solid var(--border)',
                }}
              >
                {t(CAT_KEY[c])}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="fb-title" className={label} style={{ color: 'var(--muted)' }}>{t('help.titleLabel')} *</label>
        <input id="fb-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={100} placeholder={t('help.titlePh')} className={input} style={field} />
      </div>

      <div>
        <label htmlFor="fb-desc" className={label} style={{ color: 'var(--muted)' }}>{t('help.desc')} *</label>
        <textarea id="fb-desc" value={description} onChange={e => setDescription(e.target.value)} maxLength={2000} rows={4} placeholder={t('help.descPh')} className={`${input} resize-y`} style={field} />
        {touched && !valid && <p className="text-[13px] mt-1" style={{ color: 'var(--danger)' }}>{t('help.required')}</p>}
      </div>

      {category === 'bug' && (
        <details className="rounded-xl" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
          <summary className="cursor-pointer px-4 text-[14px] font-semibold flex items-center" style={{ minHeight: '48px', color: 'var(--accent)' }}>{t('help.more')}</summary>
          <div className="px-4 pb-4 flex flex-col gap-3">
            {([['fb-steps', 'help.steps', steps, setSteps, 1000], ['fb-exp', 'help.expected', expected, setExpected, 600], ['fb-act', 'help.actual', actual, setActual, 600]] as const).map(([id, key, val, setVal, max]) => (
              <div key={id}>
                <label htmlFor={id} className={label} style={{ color: 'var(--muted)' }}>{t(key)}</label>
                <textarea id={id} value={val} onChange={e => setVal(e.target.value)} maxLength={max} rows={3} className={`${input} resize-y`} style={field} />
              </div>
            ))}
          </div>
        </details>
      )}

      <div>
        <label htmlFor="fb-email" className={label} style={{ color: 'var(--muted)' }}>{t('help.email')}</label>
        <input id="fb-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={120} className={input} style={field} />
      </div>

      <div>
        <label htmlFor="fb-ref" className={label} style={{ color: 'var(--muted)' }}>{t('help.ref')}</label>
        <input id="fb-ref" value={bookingRef} onChange={e => setBookingRef(e.target.value)} maxLength={40} placeholder="BK-XXXXXX-XXXXXX" autoCapitalize="characters" className={`${input} mono`} style={field} />
      </div>

      {session.signedIn && (
        <label className="flex items-start gap-3 text-[14px]" style={{ color: 'var(--ink-2)', minHeight: '44px' }}>
          <input type="checkbox" checked={includeWallet} onChange={e => setIncludeWallet(e.target.checked)} className="mt-1 size-5 shrink-0" style={{ accentColor: '#E6C168' }} />
          <span>{t('help.includeWallet')}</span>
        </label>
      )}

      {/* Honeypot: hidden from people and screen readers; bots tend to fill every field. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} name="website" />
        </label>
      </div>

      <p className="text-[12px] leading-relaxed" style={{ color: 'var(--subtle)' }}>{t('help.auto')}</p>
      <p className="flex items-start gap-2 text-[12px] leading-relaxed" style={{ color: 'var(--subtle)' }}>
        <Lock className="size-3.5 shrink-0 mt-0.5" aria-hidden="true" /> {t('help.privacy')}
      </p>

      {error && (
        <div role="alert" className="rounded-xl px-4 py-3" style={{ background: 'rgba(224,107,107,0.1)', border: '1px solid rgba(224,107,107,0.35)' }}>
          <p className="text-[14px] font-bold" style={{ color: 'var(--danger)' }}>{t('help.failed')}</p>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-2)' }}>{error}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="rounded-xl text-[15px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
        style={{ minHeight: '52px', background: 'var(--platinum-gradient)', color: '#06130E', boxShadow: 'var(--shadow-raised-gold)' }}
      >
        {busy && <Loader2 className="size-4 animate-spin" />} {busy ? t('help.sending') : t('help.submit')}
      </button>
    </form>
  )
}

export function FeedbackSheet({ page }: { page: string }) {
  const { t } = useLang()
  const sheet = useFeedbackSheet()
  return (
    <AnimatePresence>
      {sheet.open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeFeedback}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('help.title')}
            className="relative w-full max-w-md overflow-y-auto rounded-t-3xl px-5 pb-8 pt-3"
            style={{ background: 'rgba(6,19,14,0.98)', borderTop: '1px solid var(--border-strong)', maxHeight: '92dvh' }}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 400, damping: 36 }}
            onClick={e => e.stopPropagation()}
          >
            <div className="h-1 w-full -mt-3 mb-3 rounded-b" style={{ background: 'linear-gradient(90deg,#E6C168 0%,#FBF5E6 50%,#E6C168 100%)' }} />
            <div className="flex items-center justify-between mb-4">
              <h3 className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>{t('help.title')}</h3>
              <button onClick={closeFeedback} aria-label="Close" className="flex size-10 items-center justify-center rounded-xl" style={{ background: 'var(--surface-strong)' }}>
                <X className="size-4" style={{ color: 'var(--muted)' }} />
              </button>
            </div>
            <Form key={sheet.session} initial={sheet.category} page={page} onDone={closeFeedback} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
