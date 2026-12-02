/**
 * bgAudio — background music for NaiKiDukaan (one shared <audio>, app-wide).
 *
 * Behaviour:
 *  1. On load it tries to play. Browsers usually block sound before a gesture.
 *  2. If blocked, it starts on the user's first tap / key press anywhere
 *     (except on the speaker button, which handles its own tap).
 *  3. Tapping the speaker mutes it; that choice is remembered on this device and
 *     the music will not auto-start again until the speaker is tapped.
 *
 * The MP3 is expected at /audio/sar-jo-tera-chakraye.mp3 (public/audio/).
 * If the file is missing or unplayable, `available` becomes false.
 */

export const BGM_SRC = '/audio/sar-jo-tera-chakraye.mp3'
const STORAGE_KEY = 'naikidukaan_bgm_v1' // value 'off' = the user muted it

export interface BgAudioState {
  playing: boolean
  available: boolean
}

let state: BgAudioState = { playing: false, available: true }
const listeners = new Set<() => void>()

let audio: HTMLAudioElement | null = null
let started = false
let userMuted = false
let wantPlaying = false

function setState(next: Partial<BgAudioState>) {
  const merged = { ...state, ...next }
  if (merged.playing === state.playing && merged.available === state.available) return
  state = merged
  listeners.forEach(l => l())
}

export function subscribeBgAudio(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function getBgAudioState(): BgAudioState {
  return state
}

function remember(value: 'on' | 'off') {
  try { localStorage.setItem(STORAGE_KEY, value) } catch { /* storage unavailable */ }
}

async function attemptPlay(): Promise<boolean> {
  if (!audio) return false
  try {
    await audio.play()
    return true
  } catch {
    return false // autoplay blocked, or the file cannot be played
  }
}

/** Wait for the first real user gesture, then start the music. */
function armFirstGesture() {
  // click / touchend / keydown / pointerup count as user activation in Chrome;
  // pointerdown on touch does not, so it is deliberately not used.
  const events = ['click', 'touchend', 'pointerup', 'keydown'] as const
  const handler = (e: Event) => {
    if (userMuted || !wantPlaying || !state.available) { cleanup(); return }
    const target = e.target as Element | null
    if (target?.closest?.('[data-bgm-toggle]')) return // the speaker handles its own tap
    void attemptPlay().then(ok => { if (ok) cleanup() })
  }
  const cleanup = () => {
    events.forEach(ev => document.removeEventListener(ev, handler, true))
  }
  events.forEach(ev => document.addEventListener(ev, handler, { capture: true, passive: true }))
}

/** Call once when the app mounts. Safe to call more than once. */
export function initBackgroundAudio(): void {
  if (started || typeof window === 'undefined') return
  started = true

  try { userMuted = localStorage.getItem(STORAGE_KEY) === 'off' } catch { /* ignore */ }

  audio = new Audio(BGM_SRC)
  audio.loop = true
  audio.preload = 'metadata'
  audio.volume = 0.6

  audio.addEventListener('error', () => {
    wantPlaying = false
    setState({ available: false, playing: false })
  })
  audio.addEventListener('playing', () => setState({ playing: true }))
  audio.addEventListener('pause', () => setState({ playing: false }))

  // Pause while the tab is hidden; resume when it returns unless the user muted it.
  document.addEventListener('visibilitychange', () => {
    if (!audio) return
    if (document.hidden) audio.pause()
    else if (wantPlaying && !userMuted && state.available) void attemptPlay()
  })

  if (!userMuted) {
    wantPlaying = true
    void attemptPlay().then(ok => { if (!ok && state.available) armFirstGesture() })
  }
}

/** Speaker tap. Returns false if the music cannot be played. */
export async function toggleBackgroundAudio(): Promise<boolean> {
  if (!audio || !state.available) return false
  if (state.playing) {
    userMuted = true
    wantPlaying = false
    audio.pause()
    remember('off')
    return true
  }
  userMuted = false
  wantPlaying = true
  remember('on')
  return attemptPlay()
}
