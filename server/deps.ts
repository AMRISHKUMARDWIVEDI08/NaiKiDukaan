/** Wires the real database and chain client. Tests build their own deps instead. */
import postgres from 'postgres'
import { createChain, type ChainPort } from './chain.js'
import { loadConfig, type ServerConfig } from './config.js'
import { createResendMailer, type Mailer } from './mailer.js'

export type Sql = postgres.Sql

export interface Deps {
  sql: Sql
  chain: ChainPort
  mailer: Mailer
  config: ServerConfig
  now: () => Date
}

export function createSql(databaseUrl: string): Sql {
  // prepare:false keeps this compatible with Supabase's transaction pooler.
  return postgres(databaseUrl, { max: 3, idle_timeout: 20, prepare: false, onnotice: () => {} })
}

export function realDeps(): Deps {
  const config = loadConfig()
  // The provider is only contacted when a report is submitted and the three email settings exist.
  const mailer = createResendMailer(config.resendApiKey ?? '')
  return { sql: createSql(config.databaseUrl), chain: createChain(config.rpcUrl), mailer, config, now: () => new Date() }
}
