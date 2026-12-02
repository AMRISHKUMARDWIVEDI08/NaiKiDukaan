/**
 * bgAudio: background music for NaiKiDukaan (one shared player for the whole app).
 *
 * - Loops /audio/sar-jo-tera-chakraye.mp3.
 * - Tries to autoplay on page load. Browsers (especially Chrome on Android) often
 *   block that until the user interacts, so if play() is refused we start the music
 *   on the user's very first tap / key press anywhere on the page.
 * - There is no on/off switch. Loudness is a 0 to 100% volume (the header knob).
 *   0% keeps the track running silently so turning it up again is instant.
 * - The chosen volume is remembered on this device.
 * - iOS ignores audio.volume (it only honours audio.muted), so on iPhones the knob
 *   works as silent (0%) vs full-level. Android and desktop get the full range.
 */

export const BGM_SRC = '/audio/sar-jo-tera-chakraye.mp3'
const VOLUME_KEY = 'naikidukaan_bgm_vol_v1'
const DEFAULT_VOLUME = 0.6

export interface BgAudioState {
  playing: boolean
  /** false when the MP3 could not be loaded (missing or unsupported file) */
  available: boolean
  /** 0 to 1 */
  volume: number
}

let state: BgAudioState = { playing: false, available: true, volume: DEFAULT_VOLUME }
const listeners = new Set<() => void>()
let audio: HTMLAudioElement | null = null
let started = false
let wantPlaying = false

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

function setState(next: Partial<BgAudioState>) {
  const merged = { ...state, ...next }
  if (
    merged.playing === state.playing &&
    merged.available === state.available &&
    merged.volume === state.volume
  ) {
    return
  }
  state = merged
  listeners.forEach(l => l())
}

export function subscribeBgAudio(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getBgAudioState(): BgAudioState {
  return state
}

function readSavedVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_KEY)
    if (raw !== null) {
      const n = Number(raw)
      if (Number.isFinite(n)) return clamp01(n)
    }
  } catch {
    /* storage unavailable: use the default */
  }
  return DEFAULT_VOLUME
}

function applyVolume(v: number) {
  if (!audio) return
  audio.volume = v
  audio.muted = v === 0
}

/** Set the music volume, 0 to 1. Remembered on this device. */
export function setBackgroundVolume(v: number) {
  const vol = Math.round(clamp01(v) * 100) / 100
  try {
    window.localStorage.setItem(VOLUME_KEY, String(vol))
  } catch {
    /* ignore */
  }
  applyVolume(vol)
  setState({ volume: vol })
}

async function attemptPlay(): Promise<boolean> {
  if (!audio) return false
  try {
    await audio.play()
    return true
  } catch {
    return false
  }
}

/** If the browser blocked autoplay, start on the first real interaction. */
function armFirstGesture() {
  const events = ['pointerup', 'click', 'touchend', 'keydown'] as const
  const cleanup = () => events.forEach(ev => document.removeEventListener(ev, handler, true))
  function handler() {
    if (!wantPlaying) {
      cleanup()
      return
    }
    void attemptPlay().then(ok => {
      if (ok) cleanup()
    })
  }
  events.forEach(ev => document.addEventListener(ev, handler, { capture: true, passive: true }))
}

/** Call once when the app starts. Safe to call more than once. */
export function initBackgroundAudio() {
  if (started || typeof window === 'undefined') return
  started = true

  setState({ volume: readSavedVolume() })

  audio = new Audio(BGM_SRC)
  audio.loop = true
  // Only fetch the file's basic info up front; the track itself streams once play starts.
  audio.preload = 'metadata'
  applyVolume(state.volume)

  audio.addEventListener('playing', () => setState({ playing: true }))
  audio.addEventListener('pause', () => setState({ playing: false }))
  audio.addEventListener('error', () => {
    wantPlaying = false
    setState({ available: false, playing: false })
  })

  // Pause while the tab is hidden, resume when it comes back.
  document.addEventListener('visibilitychange', () => {
    if (!audio) return
    if (document.hidden) {
      audio.pause()
    } else if (wantPlaying) {
      void attemptPlay()
    }
  })

  wantPlaying = true
  void attemptPlay().then(ok => {
    if (!ok && state.available) armFirstGesture()
  })
}
