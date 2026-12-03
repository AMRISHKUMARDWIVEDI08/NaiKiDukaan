/**
 * Applies supabase/migrations/*.sql, in order, to the database in DATABASE_URL.
 * Each file runs once (tracked in the app_migrations table). Works on Supabase
 * Postgres and on a local Postgres. Run: bun run db:migrate
 */
import fs from 'node:fs'
import path from 'node:path'
import postgres from 'postgres'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is not set. Put your Postgres connection string in .env (never commit it).')
  process.exit(1)
}

const sql = postgres(url, { max: 1, onnotice: () => {} })
const dir = path.resolve(import.meta.dirname, '../supabase/migrations')

try {
  await sql`create table if not exists app_migrations (name text primary key, applied_at timestamptz not null default now())`
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()
  for (const file of files) {
    const done = await sql`select 1 from app_migrations where name = ${file}`
    if (done.length) {
      console.log(`skip   ${file} (already applied)`)
      continue
    }
    await sql.begin(async tx => {
      await tx.unsafe(fs.readFileSync(path.join(dir, file), 'utf8'))
      await tx`insert into app_migrations (name) values (${file})`
    })
    console.log(`applied ${file}`)
  }
} finally {
  await sql.end()
}
