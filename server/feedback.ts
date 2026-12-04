/**
 * Help & Feedback: POST /api/feedback. Open to everyone (no sign-in needed), so it is
 * guarded by server-side validation, a hidden honeypot field and a rate limit.
 *
 * Every valid report is SAVED in the database first and shown to the shop owner in the
 * dashboard. Emailing it to the admin address held in server configuration is a separate,
 * optional step: the response says `saved` and `emailSent` independently, and `emailSent`
 * is true only after the email provider accepted the message.
 */
import { ensureFeedbackSchema } from './schema.js'
import { createHmac, randomBytes } from 'node:crypto'
import type { Deps } from './deps.js'
import { HttpError, json, readJson } from './http.js'
import { requireOwner } from './merchant.js'

const CATEGORIES = {
  bug: 'Bug report',
  payment: 'Payment issue',
  booking: 'Booking issue',
  suggestion: 'Suggestion',
} as const
type Category = keyof typeof CATEGORIES

const MAX_BODY_BYTES = 20 * 1024
const PER_SENDER_PER_HOUR = 5
const ALL_SENDERS_PER_HOUR = 60
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/
const REF_RE = /^BK-[A-Z0-9-]{4,30}$/

/** Single-line text: no control characters (stops email header injection), length limited. */
function line(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

/** Multi-line text: keeps line breaks, removes other control characters. */
function block(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029]/g, '').trim().slice(0, max)
}

function senderHash(req: Request, secret: string): string {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown'
  return createHmac('sha256', secret).update(`feedback:${fwd}`).digest('hex').slice(0, 32)
}

/** Resend's built-in test sender: needs no domain, but Resend only delivers it to the account owner's own address. */
const DEFAULT_SENDER = 'NaiKiDukaan <onboarding@resend.dev>'

export async function submitFeedback(req: Request, wallet: string | null, deps: Deps): Promise<Response> {
  const { sql, config, mailer } = deps
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) throw new HttpError(413, 'That report is too long.')
  const body = await readJson(req)

  // Honeypot: real people never see or fill this field. Bots get a quiet success and nothing is sent.
  if (typeof body.website === 'string' && body.website.trim() !== '') return json({ saved: true, emailSent: false, emailStatus: 'not_attempted', reportId: 'FB-00000000' })

  const category = typeof body.category === 'string' && body.category in CATEGORIES ? (body.category as Category) : null
  if (!category) throw new HttpError(400, 'Choose a category.')
  const title = line(body.title, 100)
  if (title.length < 3) throw new HttpError(400, 'Add a short title (at least 3 characters).')
  const description = block(body.description, 2000)
  if (description.length < 10) throw new HttpError(400, 'Describe the problem or idea (at least 10 characters).')

  const email = line(body.email, 120)
  if (email && !EMAIL_RE.test(email)) throw new HttpError(400, 'That reply email does not look right.')
  const bookingRef = line(body.bookingRef, 40).toUpperCase()
  if (bookingRef && !REF_RE.test(bookingRef)) throw new HttpError(400, 'Booking references look like BK-ABC123-XYZ.')

  const isBug = category === 'bug'
  const steps = isBug ? block(body.steps, 1000) : ''
  const expected = isBug ? block(body.expected, 600) : ''
  const actual = isBug ? block(body.actual, 600) : ''

  // Only these technical details are collected, and only as short plain strings.
  const t = (body.tech && typeof body.tech === 'object' ? body.tech : {}) as Record<string, unknown>
  const tech = {
    page: line(t.page, 60),
    language: line(t.language, 20),
    browser: line(t.browser, 60),
    device: line(t.device, 30),
    appVersion: line(t.appVersion, 40),
  }

  // Wallet only if the user ticked the box AND is signed in; it comes from the server session,
  // never from the request body, so it cannot be faked.
  const includeWallet = body.includeWallet === true && wallet !== null

  // Needs the existing Resend key and the fixed recipient. With no FEEDBACK_FROM_EMAIL the
  // email goes out from Resend's own test sender, which Resend only lets reach the account
  // owner's address: if Resend refuses, its exact answer is recorded and shown to the owner.
  const emailConfigured = Boolean(config.feedbackTo && config.resendApiKey)
  const sender = config.feedbackFrom ?? DEFAULT_SENDER

  // Rate limit by a keyed hash of the sender's network address (the address itself is never stored).
  const who = senderHash(req, config.sessionSecret)
  await sql`delete from feedback_attempts where created_at < now() - interval '2 days'`
  const [mine] = await sql`select count(*)::int as n from feedback_attempts where sender_hash = ${who} and created_at > now() - interval '1 hour'`
  const [all] = await sql`select count(*)::int as n from feedback_attempts where created_at > now() - interval '1 hour'`
  if (mine.n >= PER_SENDER_PER_HOUR) throw new HttpError(429, 'You have sent several reports recently. Please try again in an hour.')
  if (all.n >= ALL_SENDERS_PER_HOUR) throw new HttpError(429, 'We are receiving many reports right now. Please try again later.')
  await sql`insert into feedback_attempts (sender_hash) values (${who})`

  const reportId = `FB-${randomBytes(4).toString('hex').toUpperCase()}`
  const walletValue = includeWallet ? wallet : null

  // 1. Save first. If this fails the sender is told the report was NOT saved.
  const insertReport = () => sql`
    insert into feedback_reports (id, category, title, description, steps, expected, actual, reply_email, booking_ref, wallet, tech)
    values (${reportId}, ${category}, ${title}, ${description}, ${steps || null}, ${expected || null}, ${actual || null},
            ${email || null}, ${bookingRef || null}, ${walletValue}, ${sql.json(tech)})`
  try {
    await insertReport()
  } catch (e) {
    // table missing (migration not run yet): create it from the fixed script, then retry once
    if ((e as { code?: string })?.code !== '42P01' || !(await ensureFeedbackSchema(sql))) throw e
    await insertReport()
  }

  // 2. Optionally email it. A failure here never loses the report and is never reported as success.
  let emailStatus: 'sent' | 'failed' | 'not_configured' = 'not_configured'
  let emailError: string | null = config.resendApiKey ? (config.feedbackTo ? null : 'FEEDBACK_TO_EMAIL is not set on the server.') : 'RESEND_API_KEY is not set on the server.'
  let domainRequired = false
  if (emailConfigured) {
    const lines = [
      `Report ${reportId}`,
      `Category: ${CATEGORIES[category]}`,
      `Title: ${title}`,
      '',
      'Description:',
      description,
    ]
    if (isBug && (steps || expected || actual)) {
      lines.push('', 'Steps to reproduce:', steps || '(not given)', '', 'Expected result:', expected || '(not given)', '', 'Actual result:', actual || '(not given)')
    }
    lines.push(
      '',
      '--- Details from the sender (not verified) ---',
      `Reply email: ${email || '(not given)'}`,
      `Booking reference: ${bookingRef || '(not given)'}`,
      `Wallet address: ${walletValue ?? '(not shared)'}`,
      '',
      '--- Technical details (automatic) ---',
      `Page: ${tech.page || '(unknown)'}`,
      `Language: ${tech.language || '(unknown)'}`,
      `Browser: ${tech.browser || '(unknown)'}`,
      `Device: ${tech.device || '(unknown)'}`,
      `App version: ${tech.appVersion || '(unknown)'}`,
      `Received: ${deps.now().toISOString()}`,
    )
    const result = await mailer.send({
      to: config.feedbackTo!,
      from: sender,
      subject: `[NaiKiDukaan] ${CATEGORIES[category]}: ${title}`.slice(0, 150),
      text: lines.join('\n'),
      replyTo: email || undefined,
    })
    emailStatus = result.ok ? 'sent' : 'failed'
    if (!result.ok) {
      emailError = result.providerError ?? (result.reason === 'unreachable' ? 'Could not reach the email provider.' : 'The email provider refused the message.')
      domainRequired = result.status === 403 && /verif|own email|testing emails|domain/i.test(emailError)
    } else {
      emailError = null
    }
  }
  await sql`
    update feedback_reports set email_status = ${emailStatus}, email_error = ${emailError}, emailed_at = ${emailStatus === 'sent' ? deps.now() : null}, updated_at = now()
    where id = ${reportId}`

  // The customer gets Resend's wording with any email address removed (a refusal can name the
  // admin address). The exact text is kept in the owner-only report.
  const publicError = emailStatus === 'failed' && emailError ? emailError.replace(/[^\s<>()"',;]+@[^\s<>()"',;]+/g, '[address hidden]') : null
  return json({ saved: true, reportId, emailSent: emailStatus === 'sent', emailStatus, emailError: publicError, emailDomainRequired: domainRequired })
}

// ---- shop owner: private list of saved reports ------------------------------------------------

const STATUSES = ['new', 'read', 'resolved'] as const

function reportDto(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    category: String(r.category),
    title: String(r.title),
    description: String(r.description),
    steps: (r.steps as string | null) ?? null,
    expected: (r.expected as string | null) ?? null,
    actual: (r.actual as string | null) ?? null,
    replyEmail: (r.reply_email as string | null) ?? null,
    bookingRef: (r.booking_ref as string | null) ?? null,
    wallet: (r.wallet as string | null) ?? null,
    tech: (r.tech ?? {}) as Record<string, string>,
    status: String(r.status),
    emailStatus: String(r.email_status),
    emailError: (r.email_error as string | null) ?? null,
    createdAt: new Date(r.created_at as string).toISOString(),
  }
}

/** GET /api/merchant/feedback (owner only) */
export async function listFeedback(wallet: string | null, deps: Deps): Promise<Response> {
  requireOwner(wallet, deps)
  const rows = await deps.sql`select * from feedback_reports order by (status = 'new') desc, created_at desc limit 200`
  const [{ n }] = await deps.sql`select count(*)::int as n from feedback_reports where status = 'new'`
  return json({ reports: rows.map(reportDto), newCount: n })
}

/** POST /api/merchant/feedback/:id/status {status} (owner only) */
export async function setFeedbackStatus(req: Request, id: string, wallet: string | null, deps: Deps): Promise<Response> {
  requireOwner(wallet, deps)
  const body = await readJson(req)
  const status = typeof body.status === 'string' && (STATUSES as readonly string[]).includes(body.status) ? body.status : null
  if (!status) throw new HttpError(400, 'Status must be new, read or resolved.')
  const rows = await deps.sql`update feedback_reports set status = ${status}, updated_at = now() where id = ${id} returning *`
  if (rows.length === 0) throw new HttpError(404, 'Report not found.')
  return json({ report: reportDto(rows[0]) })
}
