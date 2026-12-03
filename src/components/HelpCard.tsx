/** "Help & Feedback" card for the Profile tab. */
import { LifeBuoy } from 'lucide-react'
import { openFeedback } from '@/lib/feedback'
import { useLang } from '@/lib/langContext'

export function HelpCard() {
  const { t } = useLang()
  return (
    <section
      className="rounded-2xl px-4 py-4 flex flex-col gap-3"
      style={{ background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' }}
      aria-label={t('help.title')}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full" style={{ background: 'rgba(230,193,104,0.12)', border: '1px solid var(--border-strong)' }} aria-hidden="true">
          <LifeBuoy className="size-5" style={{ color: 'var(--accent)' }} />
        </span>
        <h3 className="display text-[17px] font-bold" style={{ color: 'var(--ink)' }}>{t('help.title')}</h3>
      </div>
      <p className="text-[14px] leading-relaxed" style={{ color: 'var(--muted)' }}>{t('help.card')}</p>
      <button
        onClick={() => openFeedback('bug')}
        className="rounded-xl text-[15px] font-bold"
        style={{ minHeight: '48px', background: 'var(--platinum-gradient)', color: '#06130E', boxShadow: 'var(--shadow-raised-gold)' }}
      >
        {t('help.send')}
      </button>
    </section>
  )
}
