/**
 * HeroBanner — full-width village nukkad banner for the top of Home.
 *
 * Looks for the banner artwork in /public/images/ (nukkad-banner.jpg, .png or
 * .webp). The artwork already contains the title and subtitle, so it is shown
 * uncropped at its natural ratio with no overlay. Until that file exists, a
 * text hero over the illustrated SVG is shown instead.
 */
import { useState } from 'react'
import { useLang } from '@/lib/langContext'
import { SpeakerToggle } from './SpeakerToggle'

const CANDIDATES = [
  '/images/nukkad-banner.jpg',
  '/images/nukkad-banner.png',
  '/images/nukkad-banner.webp',
]

export function HeroBanner() {
  const { t } = useLang()
  const [idx, setIdx] = useState(0)

  if (idx < CANDIDATES.length) {
    return (
      <section aria-label="NaiKiDukaan" className="app-container relative">
        <img
          src={CANDIDATES[idx]}
          alt="NaiKiDukaan (नाई की दुकान) — Sasta, Sukoon aur Style"
          className="block w-full h-auto"
          decoding="async"
          onError={() => setIdx(i => i + 1)}
        />
        <SpeakerToggle />
      </section>
    )
  }

  // Fallback until the banner file is added to public/images/
  return (
    <section className="relative overflow-hidden" aria-label="NaiKiDukaan">
      <img
        src="/images/services/nukkad-hero.svg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(180deg, rgba(11,13,16,0.35) 0%, rgba(11,13,16,0.8) 100%)' }}
        aria-hidden="true"
      />
      <div className="relative app-container px-5 md:px-8 pt-12 pb-10">
        <p className="text-[13px] font-bold uppercase mb-2" style={{ color: 'var(--accent)', letterSpacing: '0.16em' }}>
          {t('hero.eyebrow')}
        </p>
        <h1
          className="font-bold mb-2"
          style={{
            fontFamily: 'Georgia, Times New Roman, serif',
            fontSize: 'clamp(2.3rem, 9vw, 3.6rem)',
            lineHeight: 1.05,
            color: '#F8FAFC',
            letterSpacing: '-0.02em',
          }}
        >
          NaiKi<span style={{ color: '#E2E8F0' }}>Dukaan</span>{' '}
          <span className="font-semibold" style={{ fontSize: '0.5em', color: 'rgba(248,250,252,0.85)', letterSpacing: 0 }}>
            ({t('hero.native')})
          </span>
        </h1>
        <p className="text-[15px] font-medium max-w-[34ch]" style={{ color: 'rgba(248,250,252,0.88)' }}>
          {t('hero.sub')}
        </p>
      </div>
      <SpeakerToggle />
    </section>
  )
}
