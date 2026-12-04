/**
 * Help & Feedback client. A tiny shared store lets any button (the Profile card, the
 * footer link) open the one feedback sheet. Reports go to POST /api/feedback, which emails
 * them to the admin from the server. Nothing here knows the admin address.
 */
import { useSyncExternalStore } from 'react'
import { api } from '@/lib/api'

export type FeedbackCategory = 'bug' | 'payment' | 'booking' | 'suggestion'
export const FEEDBACK_CATEGORIES: FeedbackCategory[] = ['bug', 'payment', 'booking', 'suggestion']

interface SheetState {
  open: boolean
  category: FeedbackCategory
  /** bumps on every open so the form starts fresh */
  session: number
}

let state: SheetState = { open: false, category: 'bug', session: 0 }
const listeners = new Set<() => void>()
const set = (next: Partial<SheetState>) => {
  state = { ...state, ...next }
  listeners.forEach(l => l())
}

export const openFeedback = (category: FeedbackCategory = 'bug') => set({ open: true, category, session: state.session + 1 })
export const closeFeedback = () => set({ open: false })

export function useFeedbackSheet(): SheetState {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
    () => state,
  )
}

/** Only these technical details are collected: page, language, browser, device type, app version. */
export function collectTech(page: string, language: string) {
  const ua = navigator.userAgent
  const match =
    /(Edg|OPR|Firefox|FxiOS|CriOS|Chrome|Version)\/(\d+)/.exec(ua) ?? null
  const name = !match ? 'Unknown' : match[1] === 'Edg' ? 'Edge' : match[1] === 'OPR' ? 'Opera' : match[1] === 'FxiOS' ? 'Firefox' : match[1] === 'CriOS' ? 'Chrome' : match[1] === 'Version' ? 'Safari' : match[1]
  const brave = (navigator as Navigator & { brave?: unknown }).brave ? ' (Brave)' : ''
  return {
    page,
    language,
    browser: match ? `${name} ${match[2]}${brave}` : 'Unknown',
    device: /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ? 'mobile' : 'desktop',
    appVersion: __APP_VERSION__,
  }
}

export interface FeedbackInput {
  category: FeedbackCategory
  title: string
  description: string
  steps?: string
  expected?: string
  actual?: string
  email?: string
  bookingRef?: string
  includeWallet: boolean
  /** honeypot: a hidden field real people never fill */
  website: string
  tech: ReturnType<typeof collectTech>
}

export interface FeedbackResult {
  /** the report is stored securely on the server */
  saved: boolean
  /** true only if the email provider accepted the email; separate from `saved` */
  emailSent: boolean
  emailStatus: 'sent' | 'failed' | 'not_configured' | 'not_attempted'
  /** the provider's own wording when it refused the email (any address removed); never set when sent */
  emailError: string | null
  /** true when the provider says a verified sending domain is needed */
  emailDomainRequired: boolean
  reportId: string
}

export const sendFeedback = (input: FeedbackInput) => api<FeedbackResult>('/api/feedback', { method: 'POST', body: input })
