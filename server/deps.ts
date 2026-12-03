/** Wires the real database and chain client. Tests build their own deps instead. */
import postgres from 'postgres'
import { createChain, type ChainPort } from './chain.js'
import { loadConfig, type ServerConfig } from './config.js'

export type Sql = postgres.Sql

export interface Deps {
  sql: Sql
  chain: ChainPort
  config: ServerConfig
  now: () => Date
}

export function createSql(databaseUrl: string): Sql {
  // prepare:false keeps this compatible with Supabase's transaction pooler.
  return postgres(databaseUrl, { max: 3, idle_timeout: 20, prepare: false, onnotice: () => {} })
}

export function realDeps(): Deps {
  const config = loadConfig()
  return { sql: createSql(config.databaseUrl), chain: createChain(config.rpcUrl), config, now: () => new Date() }
}
