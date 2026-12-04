/**
 * GET /api/health: tells the site owner what is and is not set up, without revealing any
 * secret. It reports setting NAMES that are missing and yes/no answers only.
 */
import type { Deps } from './deps.js'
import { json } from './http.js'
import { ensureFeedbackSchema } from './schema.js'

const TABLES = ['bookings', 'notifications', 'auth_nonces', 'customer_profiles', 'feedback_attempts', 'feedback_reports'] as const

export async function health(deps: Deps): Promise<Response> {
  const { sql, config } = deps
  let database = false
  const tables: Record<string, boolean> = Object.fromEntries(TABLES.map(t => [t, false]))
  try {
    const rows = await sql`select table_name from information_schema.tables where table_schema = 'public' and table_name in ('bookings', 'notifications', 'auth_nonces', 'customer_profiles', 'feedback_attempts', 'feedback_reports')`
    database = true
    for (const r of rows) tables[String(r.table_name)] = true
  } catch {
    database = false
  }
  // If only the feedback table is missing, apply its fixed idempotent script now so the owner
  // does not need a manual SQL step, then re-check.
  if (database && !tables.feedback_reports && Object.entries(tables).every(([k, v]) => k === 'feedback_reports' || v)) {
    if (await ensureFeedbackSchema(sql)) {
      try {
        const again = await sql`select 1 from information_schema.tables where table_schema = 'public' and table_name = 'feedback_reports'`
        tables.feedback_reports = again.length > 0
      } catch { /* keep false */ }
    }
  }
  const migrationsApplied = database && Object.values(tables).every(Boolean)
  const feedbackEmail = Boolean(config.feedbackTo && config.resendApiKey)
  return json({
    ok: migrationsApplied,
    configured: true,
    database,
    tables,
    migrationsApplied,
    feedbackEmail,
    // which pieces of email delivery exist (yes/no only). Without a custom sender, email goes from
    // Resend's test sender, which Resend delivers only to the Resend account owner's address.
    feedbackEmailSetup: {
      resendApiKey: Boolean(config.resendApiKey),
      recipient: Boolean(config.feedbackTo),
      sender: config.feedbackFrom ? 'custom' : 'resend-test-sender',
    },
  })
}
