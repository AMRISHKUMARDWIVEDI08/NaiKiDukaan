/**
 * Outgoing email through Resend's HTTP API (https://resend.com). The API key lives only in
 * server environment variables. A report counts as sent only when Resend answers with
 * success; every other outcome is reported as a failure.
 */
export interface MailMessage {
  to: string
  from: string
  subject: string
  text: string
  replyTo?: string
}

export type MailResult =
  | { ok: true; id: string | null }
  | {
      ok: false
      reason: 'rejected' | 'unreachable'
      /** HTTP status Resend answered with, when it answered */
      status?: number
      /** Resend's own error text, exactly as returned (owner-only: it can echo addresses) */
      providerError?: string
    }

export interface Mailer {
  send(msg: MailMessage): Promise<MailResult>
}

export function createResendMailer(apiKey: string): Mailer {
  return {
    async send(msg) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
          body: JSON.stringify({
            from: msg.from,
            to: [msg.to],
            subject: msg.subject,
            text: msg.text,
            ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
          }),
          signal: AbortSignal.timeout(10_000),
        })
        if (!res.ok) {
          // the body is kept only for the owner-only report record; logs get the status alone
          const err = (await res.json().catch(() => ({}))) as { message?: unknown; name?: unknown }
          const providerError = (typeof err.message === 'string' ? err.message : typeof err.name === 'string' ? err.name : `HTTP ${res.status}`).slice(0, 400)
          console.error(`Feedback email rejected by provider (HTTP ${res.status})`)
          return { ok: false, reason: 'rejected', status: res.status, providerError }
        }
        const data = (await res.json().catch(() => ({}))) as { id?: string }
        return { ok: true, id: data.id ?? null }
      } catch {
        console.error('Feedback email provider unreachable')
        return { ok: false, reason: 'unreachable' }
      }
    },
  }
}
