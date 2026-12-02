/**
 * SpeakerToggle - round 50px music button for the bottom-left of the home banner.
 * Shows the speaker artwork; when the music is off it adds a clear red slash.
 */
import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { useLang } from '@/lib/langContext'
import { getBgAudioState, subscribeBgAudio, toggleBackgroundAudio } from '@/lib/bgAudio'

export function SpeakerToggle() {
  const { t } = useLang()
  const snap = useSyncExternalStore(subscribeBgAudio, getBgAudioState, getBgAudioState)
  const on = snap.playing && snap.available

  const onClick = () => {
    if (!snap.available) {
      toast.info(t('audio.missing'))
      return
    }
    void toggleBackgroundAudio()
  }

  return (
    <button
      type="button"
      data-bgm-toggle
      onClick={onClick}
      aria-pressed={on}
      aria-label={on ? t('audio.mute') : t('audio.play')}
      title={on ? t('audio.mute') : t('audio.play')}
      className="absolute left-3 bottom-3 z-10 rounded-full overflow-hidden transition-transform active:scale-95"
      style={{
        width: '50px',
        height: '50px',
        padding: 0,
        background: '#14171D',
        border: on ? '2px solid #F8FAFC' : '2px solid rgba(248,250,252,0.35)',
        boxShadow: on
          ? '0 0 0 3px rgba(226,232,240,0.22), 0 6px 18px rgba(0,0,0,0.5)'
          : '0 6px 18px rgba(0,0,0,0.5)',
      }}
    >
      <img
        src="/images/speaker-icon.png"
        alt=""
        aria-hidden="true"
        width={50}
        height={50}
        className="block w-full h-full object-cover"
        style={{ opacity: on ? 1 : 0.5, filter: 'none' }}
        draggable={false}
      />
      {!on && (
        <svg
          viewBox="0 0 50 50"
          width="50"
          height="50"
          aria-hidden="true"
          className="absolute inset-0"
        >
          <line x1="11" y1="11" x2="39" y2="39" stroke="#0B0D10" strokeWidth="6" strokeLinecap="round" />
          <line x1="11" y1="11" x2="39" y2="39" stroke="#F87171" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      )}
    </button>
  )
}
