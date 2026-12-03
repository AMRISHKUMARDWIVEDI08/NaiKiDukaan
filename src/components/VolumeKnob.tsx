/**
 * VolumeKnob: vintage radio rotary volume dial (0 to 100%), not an on/off button.
 *
 * Turn it with one finger (drag around the dial), with two fingers (twist, like
 * turning a real knob), or with the keyboard (arrow keys / Home / End).
 * It sweeps 270 degrees: 0% points to about 7 o'clock, 100% to about 5 o'clock.
 * Look: raised antique-brass knob with a ridged bevelled rim, a dark recessed base,
 * a speaker icon on its face and high-contrast tick marks. The word VOLUME sits in
 * the open gap under the dial, so the knob keeps its original 52px footprint.
 */
import { useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { useLang } from '@/lib/langContext'
import { getBgAudioState, setBackgroundVolume, subscribeBgAudio } from '@/lib/bgAudio'

const SWEEP = 270 // degrees of rotation from 0% to 100%
const TICKS = 11
const WRAP = 52 // px, outer size including the tick ring (unchanged footprint)
const KNOB = 34 // px, the brass knob itself
const WELL = 41 // px, the dark recessed base the knob sits in
const FACE = 21 // px, the dark centre of the knob (the brass rim is what is left around it)

const toAngle = (volume: number) => -SWEEP / 2 + volume * SWEEP
const norm180 = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180

function Ticks({ volume }: { volume: number }) {
  const c = WRAP / 2
  return (
    <svg width={WRAP} height={WRAP} viewBox={`0 0 ${WRAP} ${WRAP}`} className="absolute inset-0" aria-hidden="true">
      {Array.from({ length: TICKS }, (_, i) => {
        const v = i / (TICKS - 1)
        const a = ((toAngle(v) - 90) * Math.PI) / 180
        const major = i === 0 || i === (TICKS - 1) / 2 || i === TICKS - 1
        const r1 = major ? c - 6.5 : c - 5.2
        const r2 = c - 1.2
        const lit = v <= volume + 0.001
        return (
          <line
            key={i}
            x1={c + r1 * Math.cos(a)}
            y1={c + r1 * Math.sin(a)}
            x2={c + r2 * Math.cos(a)}
            y2={c + r2 * Math.sin(a)}
            stroke={lit ? '#FFE9A6' : '#9C8E62'}
            strokeWidth={major ? 2.5 : lit ? 2.1 : 1.7}
            strokeLinecap="round"
          />
        )
      })}
    </svg>
  )
}

/** Speaker on the knob face; the sound waves follow the volume. */
function SpeakerIcon({ volume }: { volume: number }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 9.5v5H7l5 4.2V5.3L7 9.5H3.5z" fill="#F3D27A" stroke="#F3D27A" strokeWidth="1" strokeLinejoin="round" />
      <path d="M15.4 9.2a4.2 4.2 0 0 1 0 5.6" stroke="#F3D27A" strokeWidth="1.9" strokeLinecap="round" opacity={volume > 0 ? 1 : 0.18} />
      <path d="M18 6.6a7.8 7.8 0 0 1 0 10.8" stroke="#F3D27A" strokeWidth="1.9" strokeLinecap="round" opacity={volume > 0.5 ? 1 : 0.18} />
    </svg>
  )
}

export function VolumeKnob() {
  const { t } = useLang()
  const { volume, available } = useSyncExternalStore(subscribeBgAudio, getBgAudioState, getBgAudioState)
  const wrapRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ last: number; mode: 'one' | 'two' } | null>(null)
  const hideTimer = useRef<number | undefined>(undefined)
  const [bubble, setBubble] = useState(false)

  const pct = Math.round(volume * 100)

  const flashBubble = (keep = false) => {
    setBubble(true)
    window.clearTimeout(hideTimer.current)
    if (!keep) hideTimer.current = window.setTimeout(() => setBubble(false), 900)
  }

  /** Angle of the current gesture: around the knob (one finger) or between two fingers. */
  const readAngle = (): { angle: number; mode: 'one' | 'two' } | null => {
    const pts = [...pointers.current.values()]
    if (pts.length >= 2) {
      return { angle: (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI, mode: 'two' }
    }
    if (pts.length === 1 && wrapRef.current) {
      const r = wrapRef.current.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      return { angle: (Math.atan2(pts[0].y - cy, pts[0].x - cx) * 180) / Math.PI, mode: 'one' }
    }
    return null
  }

  const rebase = () => {
    const a = readAngle()
    gesture.current = a ? { last: a.angle, mode: a.mode } : null
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!available) {
      toast.info(t('audio.missing'))
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    rebase()
    flashBubble(true)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const a = readAngle()
    const g = gesture.current
    if (!a || !g) return
    if (a.mode !== g.mode) {
      rebase()
      return
    }
    const d = norm180(a.angle - g.last)
    g.last = a.angle
    setBackgroundVolume(getBgAudioState().volume + d / SWEEP)
  }

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    if (pointers.current.size === 0) {
      gesture.current = null
      flashBubble(false)
    } else {
      rebase()
    }
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.1, PageDown: -0.1 }
    let next: number | null = null
    if (e.key in step) next = getBgAudioState().volume + step[e.key]
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = 1
    if (next === null) return
    e.preventDefault()
    setBackgroundVolume(next)
    flashBubble(false)
  }

  return (
    <div className="relative shrink-0" style={{ width: WRAP, height: WRAP }}>
      <div
        ref={wrapRef}
        role="slider"
        tabIndex={0}
        aria-label={t('audio.volume')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${pct}%`}
        aria-disabled={!available}
        title={`${t('audio.volume')}: ${pct}%. ${t('audio.hint')}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        onFocus={() => flashBubble(false)}
        className="absolute inset-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#F3D27A] select-none"
        style={{ touchAction: 'none', cursor: available ? 'grab' : 'not-allowed', opacity: available ? 1 : 0.4 }}
      >
        {/* Dark recessed base the knob sits in */}
        <div
          className="absolute rounded-full pointer-events-none"
          style={{
            width: WELL,
            height: WELL,
            left: (WRAP - WELL) / 2,
            top: (WRAP - WELL) / 2,
            background: 'radial-gradient(circle at 50% 38%, #0b1d16 0%, #04100b 62%, #010604 100%)',
            boxShadow:
              'inset 0 3px 6px rgba(0,0,0,0.95), inset 0 -1px 2px rgba(255,238,176,0.16), 0 1px 0 rgba(255,238,176,0.28)',
          }}
        />

        <Ticks volume={volume} />

        {/* Antique-brass knob: thick bevelled rim with a ridged edge. Rotates with the volume */}
        <div
          className="absolute rounded-full"
          style={{
            width: KNOB,
            height: KNOB,
            left: (WRAP - KNOB) / 2,
            top: (WRAP - KNOB) / 2,
            transform: `rotate(${toAngle(volume)}deg)`,
            background:
              'repeating-conic-gradient(rgba(44,26,4,0.6) 0deg 2.4deg, rgba(255,235,170,0) 2.4deg 6deg),' +
              'conic-gradient(from 25deg, #f1dc98, #b08a3a, #6b4813, #e3c97e, #f7e8b2, #a37724, #5b3c0e, #dcc176, #f1dc98)',
            boxShadow:
              '0 6px 8px -2px rgba(0,0,0,0.85), 0 2px 3px rgba(0,0,0,0.75), inset 0 1.5px 1px rgba(255,248,210,0.9), inset 0 -2.5px 3px rgba(55,32,4,0.9), 0 0 0 1px #4a3008',
            transition: 'transform 60ms linear',
          }}
        >
          {/* Dark brushed centre, bevelled so the brass rim reads as thick */}
          <div
            className="absolute rounded-full"
            style={{
              width: FACE,
              height: FACE,
              left: (KNOB - FACE) / 2,
              top: (KNOB - FACE) / 2,
              background: 'radial-gradient(circle at 35% 28%, #4d412a 0%, #1f180d 55%, #0b0905 100%)',
              border: '1px solid #3a2a0c',
              boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.9), 0 1px 0 rgba(255,236,170,0.55), 0 -1px 0 rgba(0,0,0,0.6)',
            }}
          />
          {/* Pointer notch on the rim */}
          <div
            className="absolute"
            style={{
              width: 2.6,
              height: 6.5,
              left: KNOB / 2 - 1.3,
              top: 1.6,
              borderRadius: 2,
              background: 'linear-gradient(#ffffff, #ffe9a6)',
              boxShadow: '0 0 3px rgba(255,233,166,0.95), 0 1px 1px rgba(0,0,0,0.7)',
            }}
          />
        </div>

        {/* Fixed light from above (does not rotate) + speaker icon */}
        <div
          className="absolute rounded-full pointer-events-none flex items-center justify-center"
          style={{
            width: KNOB,
            height: KNOB,
            left: (WRAP - KNOB) / 2,
            top: (WRAP - KNOB) / 2,
            background:
              'radial-gradient(ellipse 62% 36% at 38% 15%, rgba(255,255,244,0.8), rgba(255,255,244,0) 72%),' +
              'radial-gradient(circle at 70% 92%, rgba(0,0,0,0.3), rgba(0,0,0,0) 52%)',
          }}
        >
          <SpeakerIcon volume={volume} />
        </div>

        {/* Caption in the open gap under the dial */}
        <span
          className="absolute left-0 right-0 text-center pointer-events-none font-extrabold uppercase"
          style={{
            bottom: 0,
            fontSize: 8,
            lineHeight: '9px',
            letterSpacing: '0.08em',
            color: '#F3D27A',
            textShadow: '0 1px 0 #000, 0 0 3px rgba(0,0,0,0.9)',
          }}
          aria-hidden="true"
        >
          Volume
        </span>
      </div>

      {bubble && (
        <span
          className="absolute right-0 top-full mt-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-bold tabular-nums pointer-events-none z-50"
          style={{ background: '#06130E', color: '#FFE9A6', border: '1px solid var(--border-strong)', boxShadow: 'var(--shadow-raised)' }}
          aria-hidden="true"
        >
          Volume {pct}%
        </span>
      )}
    </div>
  )
}
