/**
 * bgAudio: background music for NaiKiDukaan (one shared player for the whole app).
 *
 * - Loops /audio/sar-jo-tera-chakraye.mp3.
 * - Tries to autoplay on page load. Browsers (especially Chrome on Android) often
 *   block that until the user interacts, so if play() is refused we start the music
 *   on the user's very first tap / key press anywhere on the page.
 * - Music ON/OFF switch (header button). The choice is saved in localStorage and
 *   respected on the next visit. OFF pauses immediately and never starts on a tap.
 * - Loudness is a separate 0 to 100% volume (the header knob).
 *   0% keeps the track running silently so turning it up again is instant.
 * - Every fresh page load starts at 100% volume (a turn of the knob only lasts
 *   until the page is reloaded). Browsers still decide when sound may start.
 * - iOS ignores audio.volume (it only honours audio.muted), so on iPhones the knob
 *   works as silent (0%) vs full-level. Android and desktop get the full range.
 */

export const BGM_SRC = '/audio/sar-jo-tera-chakraye.mp3'
const DEFAULT_VOLUME = 1
const PREF_KEY = 'nkd-music'

function readPref(): boolean {
  try {
    return window.localStorage.getItem(PREF_KEY) !== 'off'
  } catch {
    return true
  }
}

function writePref(on: boolean) {
  try {
    window.localStorage.setItem(PREF_KEY, on ? 'on' : 'off')
  } catch {
    // storage blocked (private mode): the choice just lasts for this visit
  }
}

export interface BgAudioState {
  playing: boolean
  /** false when the MP3 could not be loaded (missing or unsupported file) */
  available: boolean
  /** 0 to 1 */
  volume: number
  /** the user's saved Music ON/OFF choice (default ON) */
  enabled: boolean
}

let state: BgAudioState = { playing: false, available: true, volume: DEFAULT_VOLUME, enabled: true }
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
    merged.volume === state.volume &&
    merged.enabled === state.enabled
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

function applyVolume(v: number) {
  if (!audio) return
  audio.volume = v
  audio.muted = v === 0
}

/** Set the music volume, 0 to 1, for this page visit. */
export function setBackgroundVolume(v: number) {
  const vol = Math.round(clamp01(v) * 100) / 100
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

let disarm: (() => void) | null = null

/** If the browser blocked autoplay, start on the first real interaction. */
function armFirstGesture() {
  if (disarm) return
  const events = ['pointerup', 'click', 'touchend', 'keydown'] as const
  const cleanup = () => {
    events.forEach(ev => document.removeEventListener(ev, handler, true))
    disarm = null
  }
  function handler(e: Event) {
    if (!wantPlaying) {
      cleanup()
      return
    }
    // a tap on the music switch itself is handled by the switch
    if (e.target instanceof Element && e.target.closest('[data-music-toggle]')) return
    void attemptPlay().then(ok => {
      if (ok) cleanup()
    })
  }
  disarm = cleanup
  events.forEach(ev => document.addEventListener(ev, handler, { capture: true, passive: true }))
}

/** Turn the music ON or OFF and remember the choice for the next visit. */
export function setMusicEnabled(on: boolean) {
  writePref(on)
  wantPlaying = on
  setState({ enabled: on })
  if (!audio) return
  if (!on) {
    disarm?.()
    audio.pause()
    return
  }
  if (!state.available) return
  void attemptPlay().then(ok => {
    if (!ok && state.available && wantPlaying) armFirstGesture()
  })
}

/** Call once when the app starts. Safe to call more than once. */
export function initBackgroundAudio() {
  if (started || typeof window === 'undefined') return
  started = true

  // always 100% volume on a fresh load; ON/OFF comes from the saved choice
  setState({ volume: DEFAULT_VOLUME, enabled: readPref() })

  audio = new Audio(BGM_SRC)
  audio.loop = true
  // Only fetch the file's basic info up front; the track itself streams once play starts.
  audio.preload = 'metadata'
  applyVolume(state.volume)

  audio.addEventListener('playing', () => setState({ playing: true }))
  audio.addEventListener('pause', () => setState({ playing: false }))
  audio.addEventListener('error', () => {
    wantPlaying = false
    disarm?.()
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

  wantPlaying = state.enabled
  if (!wantPlaying) return
  void attemptPlay().then(ok => {
    if (!ok && state.available && wantPlaying) armFirstGesture()
  })
}
