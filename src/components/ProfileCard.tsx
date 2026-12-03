/**
 * ProfileCard: the customer's profile at the top of the Profile tab.
 * Shows a round photo (or initials), the display name and an "Edit profile" button.
 * The profile is saved on the server for the signed-in wallet, so it follows the
 * customer to other devices. Name and photo are provided by the customer and are not
 * identity-verified.
 */
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Camera, Loader2, Lock, Pencil, X } from 'lucide-react'
import { ApiError } from '@/lib/api'
import { useLang } from '@/lib/langContext'
import { PHOTO_TYPES, PhotoError, photoSrc, processPhoto, saveProfile, useProfile } from '@/lib/profile'
import { useSession } from '@/lib/session'
import { Avatar } from './Avatar'

const card = { background: 'var(--surface)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-raised)' } as const

type PhotoDraft = { kind: 'keep' } | { kind: 'remove' } | { kind: 'new'; blob: Blob; url: string }

function StatusPill({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold"
      style={{ minHeight: '28px', color: ok ? '#5aad7a' : 'var(--accent)', background: ok ? 'rgba(90,173,122,0.12)' : 'rgba(230,193,104,0.1)', border: `1px solid ${ok ? 'rgba(90,173,122,0.4)' : 'var(--border-strong)'}` }}
    >
      <span style={{ color: 'var(--muted)' }}>{label}:</span> {value}
    </span>
  )
}

export function ProfileCard() {
  const { t } = useLang()
  const session = useSession()
  const qc = useQueryClient()
  const profile = useProfile(session.signedIn)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [photo, setPhoto] = useState<PhotoDraft>({ kind: 'keep' })
  const [busy, setBusy] = useState<'photo' | 'save' | null>(null)
  const [touched, setTouched] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const saved = profile.data
  const savedName = saved?.displayName ?? ''
  const savedPhoto = saved?.hasPhoto ? photoSrc(saved.photoVersion) : null

  const clearDraftUrl = (d: PhotoDraft) => {
    if (d.kind === 'new') URL.revokeObjectURL(d.url)
  }
  useEffect(() => () => clearDraftUrl(photo), [photo])

  const openEditor = () => {
    setName(savedName)
    setPhoto({ kind: 'keep' })
    setTouched(false)
    setOpen(true)
  }
  const close = () => {
    setOpen(false)
    setPhoto({ kind: 'keep' })
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy('photo')
    try {
      const blob = await processPhoto(file)
      setPhoto({ kind: 'new', blob, url: URL.createObjectURL(blob) })
    } catch (e) {
      toast.error(e instanceof PhotoError ? t('profile.badImage') : 'Could not read that photo.')
    } finally {
      setBusy(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const nameLen = Array.from(name.trim()).length
  const nameOk = nameLen >= 2 && nameLen <= 60

  const save = async () => {
    setTouched(true)
    if (!nameOk) return
    setBusy('save')
    try {
      await saveProfile({
        displayName: name.trim(),
        photo: photo.kind === 'new' ? photo.blob : photo.kind === 'remove' ? null : undefined,
      })
      await qc.invalidateQueries({ queryKey: ['profile'] })
      toast.success(t('profile.saved'))
      close()
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not save your profile.')
    } finally {
      setBusy(null)
    }
  }

  const previewSrc = photo.kind === 'new' ? photo.url : photo.kind === 'remove' ? null : savedPhoto

  return (
    <>
      <section className="rounded-2xl px-4 py-4" style={card} aria-label={t('profile.title')}>
        <div className="flex items-center gap-4">
          <Avatar name={savedName} src={savedPhoto} size={72} />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-widest" style={{ color: 'var(--muted)' }}>{t('profile.title')}</p>
            <p className="display text-lg font-bold truncate" style={{ color: savedName ? 'var(--ink)' : 'var(--subtle)', letterSpacing: '-0.02em' }}>
              {session.signedIn ? (profile.isLoading ? '…' : savedName || t('profile.noName')) : t('profile.noName')}
            </p>
            {session.signedIn && !profile.isError && (
              <button
                onClick={openEditor}
                disabled={profile.isLoading}
                className="mt-1 inline-flex items-center gap-2 rounded-xl px-4 text-[14px] font-bold disabled:opacity-60"
                style={{ minHeight: '44px', background: 'var(--platinum-gradient)', color: '#06130E', boxShadow: 'var(--shadow-raised-gold)' }}
              >
                <Pencil className="size-4" /> {t('profile.edit')}
              </button>
            )}
          </div>
        </div>

        {/* Two separate steps: the wallet is connected, then the booking account is signed in */}
        <div className="mt-3 flex flex-wrap gap-2" role="status" aria-live="polite">
          <StatusPill label={t('profile.stWallet')} value={session.isConnected ? t('profile.stConnected') : t('profile.stNotConnected')} ok={session.isConnected} />
          <StatusPill label={t('profile.stAccount')} value={session.signedIn ? t('profile.stSignedIn') : t('profile.stNotSignedIn')} ok={session.signedIn} />
        </div>

        {!session.isConnected ? (
          <p className="text-[13px] mt-3" style={{ color: 'var(--muted)' }}>{t('profile.connect')}</p>
        ) : session.serviceError ? (
          <div role="alert" className="mt-3 rounded-xl px-3 py-3" style={{ background: 'rgba(224,107,107,0.1)', border: '1px solid rgba(224,107,107,0.35)' }}>
            <p className="text-[14px] font-bold" style={{ color: 'var(--danger)' }}>{t('profile.serviceDown')}</p>
            <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-2)' }}>{session.serviceError}</p>
          </div>
        ) : !session.signedIn ? (
          <div className="mt-3 rounded-xl px-3 py-3 flex flex-col gap-2" style={{ background: 'rgba(230,193,104,0.08)', border: '1px solid var(--border-strong)' }}>
            <p className="text-[13px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>{t('profile.signInWhy')}</p>
            <button
              onClick={() => void session.signIn().catch(e => toast.error(/rejected|denied/i.test(String((e as Error)?.message)) ? 'Sign-in was cancelled in your wallet.' : ((e as Error)?.message ?? 'Sign-in failed.')))}
              disabled={session.signingIn || session.loading}
              className="rounded-xl px-4 text-[15px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              style={{ minHeight: '48px', background: 'var(--platinum-gradient)', color: '#06130E', boxShadow: 'var(--shadow-raised-gold)' }}
            >
              {session.signingIn && <Loader2 className="size-4 animate-spin" />} {t('profile.signInWallet')}
            </button>
          </div>
        ) : profile.isError ? (
          <div role="alert" className="mt-3 rounded-xl px-3 py-3" style={{ background: 'rgba(224,107,107,0.1)', border: '1px solid rgba(224,107,107,0.35)' }}>
            <p className="text-[14px] font-bold" style={{ color: 'var(--danger)' }}>{t('profile.loadFailed')}</p>
            <p className="text-[13px] mt-0.5" style={{ color: 'var(--ink-2)' }}>{(profile.error).message}</p>
            <button onClick={() => void profile.refetch()} className="mt-2 rounded-xl px-3 text-[13px] font-semibold" style={{ minHeight: '44px', background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)' }}>Retry</button>
          </div>
        ) : null}

        <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed" style={{ color: 'var(--subtle)' }}>
          <Lock className="size-3.5 shrink-0 mt-0.5" aria-hidden="true" /> {t('profile.private')}
        </p>
      </section>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => busy === null && close()}
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t('profile.edit')}
              className="relative w-full max-w-md overflow-y-auto rounded-t-3xl px-5 pb-8 pt-3"
              style={{ background: 'rgba(6,19,14,0.98)', borderTop: '1px solid var(--border-strong)', maxHeight: '92dvh' }}
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 400, damping: 36 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="h-1 w-full -mt-3 mb-3 rounded-b" style={{ background: 'linear-gradient(90deg,#E6C168 0%,#FBF5E6 50%,#E6C168 100%)' }} />
              <div className="flex items-center justify-between mb-4">
                <h3 className="display font-bold text-lg" style={{ color: 'var(--ink)' }}>{t('profile.edit')}</h3>
                <button onClick={close} disabled={busy !== null} aria-label={t('profile.cancel')} className="flex size-10 items-center justify-center rounded-xl" style={{ background: 'var(--surface-strong)' }}>
                  <X className="size-4" style={{ color: 'var(--muted)' }} />
                </button>
              </div>

              <div className="flex flex-col items-center gap-3 mb-5">
                <Avatar name={name || savedName} src={previewSrc} size={112} />
                <input
                  ref={fileRef}
                  type="file"
                  accept={PHOTO_TYPES.join(',')}
                  className="sr-only"
                  id="profile-photo-input"
                  onChange={e => void onFile(e.target.files?.[0])}
                />
                <div className="flex flex-wrap justify-center gap-2">
                  <label
                    htmlFor="profile-photo-input"
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 text-[14px] font-bold"
                    style={{ minHeight: '44px', background: 'var(--surface)', border: '1px solid var(--border-strong)', color: 'var(--ink)' }}
                  >
                    {busy === 'photo' ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
                    {previewSrc ? t('profile.change') : t('profile.choose')}
                  </label>
                  {previewSrc && (
                    <button
                      type="button"
                      onClick={() => setPhoto({ kind: 'remove' })}
                      className="rounded-xl px-4 text-[14px] font-semibold"
                      style={{ minHeight: '44px', background: 'var(--surface-strong)', border: '1px solid var(--border)', color: 'var(--muted)' }}
                    >
                      {t('profile.remove')}
                    </button>
                  )}
                </div>
                <p className="text-[12px] text-center" style={{ color: 'var(--subtle)' }}>{t('profile.photo')} · {t('profile.formats')}</p>
              </div>

              <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--muted)' }} htmlFor="profile-name">{t('profile.name')} *</label>
              <input
                id="profile-name"
                value={name}
                onChange={e => setName(e.target.value)}
                onBlur={() => setTouched(true)}
                maxLength={60}
                autoComplete="name"
                placeholder={t('profile.namePh')}
                className="w-full rounded-xl px-4 text-[16px] outline-none"
                style={{
                  minHeight: '48px',
                  background: 'linear-gradient(180deg, #0A2018 0%, #0E2A20 100%)',
                  boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.55), 0 1px 0 rgba(255,238,176,0.18)',
                  border: `1.5px solid ${touched && !nameOk ? 'rgba(224,107,107,0.6)' : 'rgba(230,193,104,0.55)'}`,
                  color: 'var(--ink)',
                }}
              />
              {touched && !nameOk && <p className="text-[13px] mt-1" style={{ color: 'var(--danger)' }}>{t('profile.nameError')}</p>}

              <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed" style={{ color: 'var(--subtle)' }}>
                <Lock className="size-3.5 shrink-0 mt-0.5" aria-hidden="true" /> {t('profile.private')}
              </p>

              <div className="flex gap-2 mt-5">
                <button onClick={close} disabled={busy !== null} className="flex-1 rounded-xl text-[15px] font-semibold disabled:opacity-60" style={{ minHeight: '52px', background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--muted)' }}>
                  {t('profile.cancel')}
                </button>
                <button
                  onClick={() => void save()}
                  disabled={busy !== null}
                  className="flex-[2] rounded-xl text-[15px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                  style={{ minHeight: '52px', background: 'var(--platinum-gradient)', color: '#06130E', boxShadow: 'var(--shadow-raised-gold)' }}
                >
                  {busy === 'save' && <Loader2 className="size-4 animate-spin" />} {busy === 'save' ? t('profile.saving') : t('profile.save')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
