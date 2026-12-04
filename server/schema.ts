/**
 * Self-healing for the feedback table. If the Supabase migration for `feedback_reports` was
 * never run, the server applies the exact same idempotent script itself (fixed text, no user
 * input), once per server start, so a saved report never depends on a manual SQL step.
 * The text below must stay identical to supabase/migrations/20261204100000_feedback_reports.sql
 * (scripts/test-booking-api.ts checks this).
 */
import type { Sql } from 'postgres'

export const FEEDBACK_REPORTS_SQL = `-- Help & Feedback reports are saved here first, so none is lost when email is not set up.
-- Private: row level security on with no policies, no access for the Supabase anon /
-- authenticated roles. Only the server connects, and it shows reports only to the shop owner.
--
-- Personal data: reports can contain what the customer typed, an optional reply email and
-- booking reference, and a wallet address ONLY when the customer ticked the box. The sender's
-- network address is never stored here.
--
-- Safe to run more than once (the server also applies this exact script itself when the table
-- is missing, see server/schema.ts).

create table if not exists feedback_reports (
  id            text primary key check (id ~ '^FB-[0-9A-F]{8}$'),
  category      text not null check (category in ('bug', 'payment', 'booking', 'suggestion')),
  title         text not null check (char_length(title) between 3 and 100),
  description   text not null check (char_length(description) between 10 and 2000),
  steps         text,
  expected      text,
  actual        text,
  reply_email   text,
  booking_ref   text,
  wallet        text check (wallet is null or wallet ~ '^0x[0-9a-f]{40}$'),
  -- automatic technical details only: page, language, browser, device, app version
  tech          jsonb not null default '{}'::jsonb,
  -- the shop admin's own triage state
  status        text not null default 'new' check (status in ('new', 'read', 'resolved')),
  -- what happened with the optional email: it is never claimed as sent unless the provider accepted it
  email_status  text not null default 'not_attempted' check (email_status in ('not_attempted', 'not_configured', 'sent', 'failed')),
  emailed_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- the email provider's exact answer when it refused the email (owner-only; never sent to the browser unredacted)
alter table feedback_reports add column if not exists email_error text;

create index if not exists feedback_reports_status_idx on feedback_reports (status, created_at desc);

alter table feedback_reports enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on feedback_reports from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on feedback_reports from authenticated;
  end if;
end $$;
`

let applied: Promise<boolean> | null = null

/** Returns true when the table exists afterwards. Never throws. */
export function ensureFeedbackSchema(sqlClient: Sql): Promise<boolean> {
  applied ??= (async () => {
    try {
      await sqlClient.unsafe(FEEDBACK_REPORTS_SQL)
      return true
    } catch (e) {
      console.error('Could not create feedback_reports:', (e as { code?: string })?.code ?? 'error')
      return false
    }
  })()
  const p = applied
  // a failed attempt may be retried on the next call
  void p.then(ok => { if (!ok) applied = null })
  return p
}

/** test helper */
export function resetEnsureForTests() { applied = null }
