/** Circular profile picture, or a clean initials avatar when there is no photo. */
import { useState } from 'react'
import { initialsOf } from '@/lib/profile'

export function Avatar({ name, src, size = 56 }: { name: string | null | undefined; src?: string | null; size?: number }) {
  const [failed, setFailed] = useState<string | null>(null)
  const initials = initialsOf(name)
  const showImg = Boolean(src) && failed !== src
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full select-none"
      style={{
        width: size,
        height: size,
        background: 'linear-gradient(145deg,#1F6B50 0%,#0B2A20 100%)',
        border: '2px solid var(--border-strong)',
        boxShadow: 'var(--shadow-raised)',
      }}
      role="img"
      aria-label={name ? `Profile picture of ${name}` : 'Profile picture'}
    >
      {showImg ? (
        <img src={src!} alt="" width={size} height={size} className="h-full w-full object-cover" onError={() => setFailed(src ?? null)} draggable={false} />
      ) : initials ? (
        <span className="display font-bold" style={{ fontSize: size * 0.38, color: '#F3D27A', letterSpacing: '0.02em' }}>{initials}</span>
      ) : (
        <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="7" r="3.5" stroke="#E6C168" strokeWidth="1.6" />
          <path d="M3 18c0-3.9 3.1-7 7-7s7 3.1 7 7" stroke="#E6C168" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}
    </span>
  )
}
