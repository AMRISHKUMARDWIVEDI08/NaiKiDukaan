import { useEffect, useRef, useState } from 'react'
import { Music2, Volume2, VolumeX } from 'lucide-react'

const AUDIO_SRC = '/audio/sir%20jo%20tera%20chakraye%20-100.mp3'
const STORAGE_KEY = 'naikidukaan-welcome-music-enabled'

export function WelcomeMusic() {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    // Respect an explicit OFF choice from the visitor.
    if (window.localStorage.getItem(STORAGE_KEY) === 'off') return

    audio.volume = 0.35
    const attemptAutoplay = async () => {
      try {
        await audio.play()
        setIsPlaying(true)
        setBlocked(false)
        window.localStorage.setItem(STORAGE_KEY, 'on')
      } catch {
        // Mobile browsers commonly block sound until the visitor taps.
        setIsPlaying(false)
        setBlocked(true)
      }
    }

    void attemptAutoplay()
  }, [])

  const turnOn = async () => {
    const audio = audioRef.current
    if (!audio) return
    try {
      audio.volume = 0.35
      await audio.play()
      setIsPlaying(true)
      setBlocked(false)
      window.localStorage.setItem(STORAGE_KEY, 'on')
    } catch {
      setIsPlaying(false)
      setBlocked(true)
    }
  }

  const turnOff = () => {
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.currentTime = 0
    }
    setIsPlaying(false)
    setBlocked(false)
    window.localStorage.setItem(STORAGE_KEY, 'off')
  }

  return (
    <>
      <audio
        ref={audioRef}
        src={AUDIO_SRC}
        preload="none"
        loop
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={() => {
          setIsPlaying(false)
          setBlocked(true)
        }}
      />
      <div
        className="fixed right-3 z-[60] flex items-center gap-2 rounded-full border border-white/15 bg-[#171b22]/95 px-3 py-2 text-sm text-white shadow-xl backdrop-blur"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 88px)' }}
      >
        <Music2 size={16} aria-hidden="true" />
        <span className="hidden sm:inline">Welcome Music</span>
        {isPlaying ? (
          <button
            type="button"
            onClick={turnOff}
            aria-label="Turn welcome music off"
            title="Music OFF"
            className="flex min-h-9 items-center gap-1 rounded-full bg-white/10 px-3 font-semibold hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <VolumeX size={16} /> OFF
          </button>
        ) : (
          <button
            type="button"
            onClick={turnOn}
            aria-label="Turn welcome music on"
            title="Music ON"
            className="flex min-h-9 items-center gap-1 rounded-full bg-amber-500 px-3 font-semibold text-black hover:bg-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <Volume2 size={16} /> ON
          </button>
        )}
        {blocked && !isPlaying && (
          <span className="hidden md:inline text-xs text-white/70">Tap ON to play</span>
        )}
      </div>
    </>
  )
}
