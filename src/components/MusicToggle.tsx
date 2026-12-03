/**
 * MusicToggle: Music ON/OFF switch for the header.
 * ON shows a lit gold pill with a moving equalizer; OFF shows a dim pill with a
 * crossed-out note. The choice is saved by bgAudio (localStorage).
 */
import { useSyncExternalStore } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { toast } from 'sonner'
import { useLang } from '@/lib/langContext'
import { getBgAudioState, setMusicEnabled, subscribeBgAudio } from '@/lib/bgAudio'

const BAR_HEIGHTS = [
  [5, 13, 7],
  [12, 5, 14],
  [7, 14, 5],
]

function Equalizer({ on, animate }: { on: boolean; animate: boolean }) {
  return (
    <span className="flex h-4 w-4 items-end justify-center gap-[2px]" aria-hidden="true">
      {BAR_HEIGHTS.map((h, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full"
          style={{ background: on ? '#06130E' : 'var(--muted)', height: on ? undefined : 4 }}
          animate={on && animate ? { height: h } : { height: on ? 9 : 4 }}
          transition={on && animate ? { duration: 0.9 + i * 0.15, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
        />
      ))}
    </span>
  )
}

export function MusicToggle() {
  const { t } = useLang()
  const { enabled, playing, available } = useSyncExternalStore(subscribeBgAudio, getBgAudioState, getBgAudioState)
  const reduce = useReducedMotion()
  const on = enabled && available

  const onClick = () => {
    if (!available) {
      toast.info(t('audio.missing'))
      return
    }
    setMusicEnabled(!enabled)
  }

  return (
    <button
      type="button"
      data-music-toggle
      onClick={onClick}
      role="switch"
      aria-checked={on}
      aria-label={on ? t('audio.on') : t('audio.off')}
      title={on ? t('audio.turnOff') : t('audio.turnOn')}
      className="raised-press flex shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-extrabold uppercase tracking-wide whitespace-nowrap"
      style={{
        minHeight: '44px',
        minWidth: '44px',
        background: on ? 'var(--gold-gradient)' : 'var(--surface)',
        color: on ? '#06130E' : 'var(--muted)',
        border: on ? '1px solid rgba(255,243,184,0.8)' : '1px solid var(--border)',
        boxShadow: on ? 'var(--shadow-raised)' : 'none',
        opacity: available ? 1 : 0.5,
      }}
    >
      <Equalizer on={on} animate={playing && !reduce} />
      <span className="min-[400px]:hidden">{on ? 'ON' : 'OFF'}</span>
      <span className="hidden min-[400px]:inline">{on ? t('audio.on') : t('audio.off')}</span>
    </button>
  )
}
