import { attachDatabasePool } from '@vercel/functions'
import pg from 'pg'

let pool: pg.Pool | undefined

/** One small pool per server instance, reused between requests. The 3-second query limit is set on the app_reader role. */
export function database(): pg.Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw new Error('DATABASE_URL is not set. See .env.example.')
    pool = new pg.Pool({ connectionString, max: 5, connectionTimeoutMillis: 10_000 })
    attachDatabasePool(pool) // closes idle connections before Vercel pauses the server
    pool.on('error', (e) => console.error('Idle database connection failed:', e.message)) // otherwise Node exits
  }
  return pool
}
