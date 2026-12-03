/**
 * HeroBanner — full-width village nukkad banner for the top of Home.
 *
 * Responsive <picture>: four WebP widths of the same artwork (480, 768, 1200 and
 * the native 1280) so each screen downloads the smallest file that is still
 * sharp, and nothing is ever stretched past its real size. The artwork already
 * carries the NaiKiDukaan title, the Hindi name, the tagline, the mirror and a
 * "We accept USDC" sign; the QR drawn in it is decorative. The working QR is the
 * scan card directly below. Width/height are set so the page doesn't jump while
 * the image loads. If the files are missing, a text hero over the SVG scene is
 * shown instead.
 */
import { useState } from 'react'
import { useLang } from '@/lib/langContext'

const WIDTHS = [480, 768, 1200, 1280] as const
const SRCSET = WIDTHS.map(w => `/images/nukkad-banner-${w}.webp ${w}w`).join(', ')
// the app column is 100vw on phones, 760px on tablets and up to 1120px on desktop
const SIZES = '(min-width: 1100px) 1120px, (min-width: 768px) 760px, 100vw'

export function HeroBanner() {
  const { t } = useLang()
  const [failed, setFailed] = useState(false)

  if (!failed) {
    return (
      <section aria-label="NaiKiDukaan" className="app-container">
        <picture>
          <source type="image/webp" srcSet={SRCSET} sizes={SIZES} />
          <img
            src="/images/nukkad-banner-1280.webp"
            width={1280}
            height={543}
            alt="NaiKiDukaan (नाई की दुकान): Sasta, Sukoon aur Style. A village barber shop under a banyan tree. The USDC sign and QR drawn in the picture are decorative; use the scan card below to pay."
            className="block w-full h-auto"
            decoding="async"
            onError={() => setFailed(true)}
          />
        </picture>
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
        style={{ background: 'linear-gradient(180deg, rgba(6,19,14,0.35) 0%, rgba(6,19,14,0.8) 100%)' }}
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
            color: '#FBF5E6',
            letterSpacing: '-0.02em',
          }}
        >
          NaiKi<span style={{ color: '#E6C168' }}>Dukaan</span>{' '}
          <span className="font-semibold" style={{ fontSize: '0.5em', color: 'rgba(251,245,230,0.85)', letterSpacing: 0 }}>
            ({t('hero.native')})
          </span>
        </h1>
        <p className="text-[15px] font-medium max-w-[34ch]" style={{ color: 'rgba(251,245,230,0.88)' }}>
          {t('hero.sub')}
        </p>
      </div>
    </section>
  )
}
