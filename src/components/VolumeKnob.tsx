/**
 * VolumeKnob: vintage radio rotary volume dial (0 to 100%), not an on/off button.
 *
 * Turn it with one finger (drag around the dial), with two fingers (twist, like
 * turning a real knob), or with the keyboard (arrow keys / Home / End).
 * It sweeps 270 degrees: 0% points to about 7 o'clock, 100% to about 5 o'clock.
 * The tiny two-finger-turn icon on the red cap is a hint, not a control.
 */
import { useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { useLang } from '@/lib/langContext'
import { getBgAudioState, setBackgroundVolume, subscribeBgAudio } from '@/lib/bgAudio'

const SWEEP = 270 // degrees of rotation from 0% to 100%
const TICKS = 11
const WRAP = 52 // px, outer size including the tick ring
const KNOB = 38 // px, the metal knob itself

const toAngle = (volume: number) => -SWEEP / 2 + volume * SWEEP
const norm180 = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180

function Ticks({ volume }: { volume: number }) {
  const c = WRAP / 2
  return (
    <svg width={WRAP} height={WRAP} viewBox={`0 0 ${WRAP} ${WRAP}`} className="absolute inset-0" aria-hidden="true">
      {Array.from({ length: TICKS }, (_, i) => {
        const v = i / (TICKS - 1)
        const a = ((toAngle(v) - 90) * Math.PI) / 180
        const r1 = c - 5
        const r2 = c - 1.5
        const lit = v <= volume + 0.001
        return (
          <line
            key={i}
            x1={c + r1 * Math.cos(a)}
            y1={c + r1 * Math.sin(a)}
            x2={c + r2 * Math.cos(a)}
            y2={c + r2 * Math.sin(a)}
            stroke={lit ? '#F3D27A' : 'rgba(248,250,252,0.22)'}
            strokeWidth={lit ? 2 : 1.4}
            strokeLinecap="round"
          />
        )
      })}
    </svg>
  )
}

/** Two fingertips with curved arrows: "turn with two fingers". */
function TwoFingerTurnIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="7" cy="16" r="2.6" fill="#FFE9A6" />
      <circle cx="17" cy="8" r="2.6" fill="#FFE9A6" />
      <path d="M4.5 9.5 A8.5 8.5 0 0 1 11 4" stroke="#FFE9A6" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M9.6 2.9 L11.4 4.1 L9.9 5.9" stroke="#FFE9A6" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 14.5 A8.5 8.5 0 0 1 13 20" stroke="#FFE9A6" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M14.4 21.1 L12.6 19.9 L14.1 18.1" stroke="#FFE9A6" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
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
        <Ticks volume={volume} />

        {/* Metal knob: rotates with the volume */}
        <div
          className="absolute rounded-full"
          style={{
            width: KNOB,
            height: KNOB,
            left: (WRAP - KNOB) / 2,
            top: (WRAP - KNOB) / 2,
            transform: `rotate(${toAngle(volume)}deg)`,
            background:
              'repeating-conic-gradient(rgba(0,0,0,0.30) 0deg 2.2deg, rgba(255,255,255,0) 2.2deg 5.5deg),' +
              'conic-gradient(from 20deg, #fff1b8, #c9962f, #7a4f10, #f3d27a, #fff6c9, #b07a1c, #6a430c, #f0cf7a, #fff1b8)',
            boxShadow:
              '0 5px 9px rgba(0,0,0,0.7), 0 1px 0 rgba(255,255,255,0.45) inset, 0 -3px 4px rgba(0,0,0,0.55) inset, 0 0 0 1px #5a3a0a',
            transition: 'transform 60ms linear',
          }}
        >
          {/* Red bakelite cap */}
          <div
            className="absolute rounded-full"
            style={{
              width: KNOB * 0.62,
              height: KNOB * 0.62,
              left: KNOB * 0.19,
              top: KNOB * 0.19,
              background: 'radial-gradient(circle at 32% 28%, #ff9a8a 0%, #e0242b 38%, #8a0d14 76%, #4a0509 100%)',
              border: '1.5px solid #e9c46a',
              boxShadow: '0 2px 3px rgba(0,0,0,0.6), 0 1px 1px rgba(255,255,255,0.35) inset',
            }}
          />
          {/* Pointer line */}
          <div
            className="absolute"
            style={{
              width: 3,
              height: 9,
              left: KNOB / 2 - 1.5,
              top: 2.5,
              borderRadius: 2,
              background: 'linear-gradient(#ffffff, #ffe08a)',
              boxShadow: '0 0 3px rgba(255,224,138,0.9), 0 1px 1px rgba(0,0,0,0.6)',
            }}
          />
        </div>

        {/* Fixed light reflection (does not rotate) + two-finger hint */}
        <div
          className="absolute rounded-full pointer-events-none flex items-center justify-center"
          style={{
            width: KNOB,
            height: KNOB,
            left: (WRAP - KNOB) / 2,
            top: (WRAP - KNOB) / 2,
            background:
              'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.55), rgba(255,255,255,0) 42%),' +
              'radial-gradient(circle at 72% 88%, rgba(0,0,0,0.28), rgba(0,0,0,0) 50%)',
          }}
        >
          <TwoFingerTurnIcon />
        </div>
      </div>

      {bubble && (
        <span
          className="absolute right-0 top-full mt-1 rounded-lg px-2 py-1 text-[13px] font-bold tabular-nums pointer-events-none z-50"
          style={{ background: '#14171D', color: '#F3D27A', border: '1px solid var(--border-strong)' }}
          aria-hidden="true"
        >
          {pct}%
        </span>
      )}
    </div>
  )
}
