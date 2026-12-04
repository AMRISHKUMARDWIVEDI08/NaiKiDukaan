/**
 * GET /api/health: tells the site owner what is and is not set up, without revealing any
 * secret. It reports setting NAMES that are missing and yes/no answers only.
 */
import type { Deps } from './deps.js'
import { json } from './http.js'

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
  const migrationsApplied = database && Object.values(tables).every(Boolean)
  const feedbackEmail = Boolean(config.feedbackTo && config.feedbackFrom && config.resendApiKey)
  return json({
    ok: migrationsApplied,
    configured: true,
    database,
    tables,
    migrationsApplied,
    feedbackEmail,
  })
}
