import { fileURLToPath } from 'node:url'
import { runner } from 'node-pg-migrate'

/**
 * Applies the numbered files in db/migrations that this database has not had yet. Needs a direct connection.
 * Even a dry run creates the history table, pgmigrations, if it is missing: the library does that first.
 */
export async function migrate(databaseUrl: string, { dryRun = false, direction = 'up' as 'up' | 'down', count = Infinity } = {}) {
  const done = await runner({
    databaseUrl, dryRun, direction, count,
    dir: fileURLToPath(new URL('../db/migrations', import.meta.url)),
    migrationsTable: 'pgmigrations',
    singleTransaction: true, // all pending files or none; the library's own default here is one at a time
    log: () => {},
  })
  return done.map((m) => m.name)
}
