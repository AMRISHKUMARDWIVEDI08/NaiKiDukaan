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

export type MailResult = { ok: true; id: string | null } | { ok: false; reason: 'rejected' | 'unreachable' }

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
          // log the status only: the response body can echo addresses
          console.error(`Feedback email rejected by provider (HTTP ${res.status})`)
          return { ok: false, reason: 'rejected' }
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
