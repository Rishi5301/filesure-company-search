// Read-only timing of the search on the Neon development database, one request at a time. Reads its address from .env.local.
//   npm run build && npm start -- -p 3111      in one terminal
//   npx tsx analysis/benchmark/latency.ts http://localhost:3111
// (b) and (c) include the distance from this computer to Singapore. The app on Vercel runs next to the database.
import { readFileSync } from 'node:fs'
import pg from 'pg'
import { search } from '../../src/search/search.ts'

const PER_KIND = 20
process.loadEnvFile('.env.local')
const address = new URL(process.env.DATABASE_URL!)
const development = new URL(process.env.DEVELOPMENT_DIRECT_URL!)
if (address.username !== 'app_reader' || address.hostname.replace('-pooler', '') !== development.hostname) throw new Error('Not the read-only role on development.')
const site = process.argv[2]!

const timed = async (work: () => Promise<unknown>) => { const start = performance.now(); await work(); return performance.now() - start }
const at = (list: number[], p: number) => [...list].sort((a, b) => a - b)[Math.max(0, Math.ceil(list.length * p) - 1)]! // nearest rank
const both = (list: number[], digits = 0) => `${at(list, 0.5).toFixed(digits)} / ${at(list, 0.95).toFixed(digits)}`
const spread = <T>(list: T[]) => Array.from({ length: PER_KIND }, (_, i) => list[Math.floor((i * list.length) / PER_KIND)]!)

const rows = readFileSync('data/companies.csv', 'utf8').trim().split('\n').slice(1).map((l) => l.split(','))
const sets: Record<string, { q: string }[]> = JSON.parse(readFileSync('analysis/benchmark/queries.json', 'utf8'))
const tally = new Map<string, number>()
for (const w of rows.flatMap((r) => r[1]!.toLowerCase().split(' '))) if (!['private', 'limited', 'india'].includes(w)) tally.set(w, (tally.get(w) ?? 0) + 1)
const words = [...tally].sort((a, b) => b[1] - a[1]).map(([w]) => w)
const from = (set: string) => sets[set]!.map((x) => x.q)
const kinds: Record<string, string[]> = {
  'common word': words.slice(0, PER_KIND),
  'exact name': spread([...new Set(rows.map((r) => r[1]!))]),
  misspelling: [...spread(from('typos_1')).slice(0, PER_KIND / 2), ...spread(from('real_changes_2')).slice(PER_KIND / 2)],
  'previous name': spread(rows.map((r) => r[2]!).filter(Boolean)),
  'number, exact': spread(rows.map((r) => r[0]!)),
  'number, close': spread(from('number_2_mistakes')),
  'number, part': spread([...new Set(rows.map((r) => r[0]!.slice(6, 12)))]),
  '1-2 letters': spread([...new Set(words.flatMap((w) => [w.slice(0, 1), w.slice(0, 2)]))]),
  'no match': spread(from('none_missing_pair')),
}

const connect = () => new pg.Pool({ connectionString: address.href, max: 5, connectionTimeoutMillis: 20_000 })
const pool = connect()
const first = await timed(() => pool.query('select 1'))
const { rows: [up] } = await pool.query('select extract(epoch from now() - pg_postmaster_start_time())::int as seconds')
console.log(`first query of this run: ${first.toFixed(0)} ms; the database had been running for ${up.seconds} s (a few seconds means it was asleep)`)

const trips: number[] = []
const fresh: number[] = []
for (let i = 0; i < 10; i++) { const p = connect(); fresh.push(await timed(() => p.query('select 1'))); await p.end() }
console.log(`new connection plus one query, database awake, p50 / max of 10: ${at(fresh, 0.5).toFixed(0)} / ${Math.max(...fresh).toFixed(0)} ms`)

const url = (q: string) => `${site}/api/search?q=${encodeURIComponent(q)}`
const get = async (q: string) => { const r = await fetch(url(q)); if (!r.ok) throw new Error(`HTTP ${r.status}`); await r.text() }
for (const list of Object.values(kinds)) { await search(pool, list[0]!); await get(list[0]!) } // warm-up, not measured

const table = Object.keys(kinds).map((kind) => ({ kind, found: 0, queries: [] as number[], database: [] as number[], planning: [] as number[], searched: [] as number[], http: [] as number[] }))
for (let i = 0; i < PER_KIND; i++) { // one of each kind in turn, so a slow moment does not hit one kind only
  trips.push(await timed(() => pool.query('select 1')), await timed(() => pool.query('select 1')))
  for (const t of table) {
    const q = kinds[t.kind]![i]!
    const ran: [string, unknown[] | undefined][] = []
    const recording = { query: (sql: string, values?: unknown[]) => { ran.push([sql, values]); return pool.query(sql, values) } }
    t.searched.push(await timed(async () => { if ((await search(recording, q)).results.length) t.found++ }))
    t.http.push(await timed(() => get(q)))
    let [execution, planning] = [0, 0]
    for (const [sql, values] of ran) {
      const plan = (await pool.query(`explain (analyze, format json) ${sql}`, values)).rows[0]['QUERY PLAN'][0]
      execution += plan['Execution Time']; planning += plan['Planning Time']
    }
    t.database.push(execution); t.planning.push(planning); t.queries.push(ran.length)
  }
}
await pool.end()
const line = (t: (typeof table)[number]) => ({ kind: t.kind, searches: t.searched.length, 'found something': t.found, 'SQL queries': `${at(t.queries, 0.5)}, at most ${Math.max(...t.queries)}`,
  '(a) execution': both(t.database, 1), planning: both(t.planning, 1), '(b) search()': both(t.searched), '(c) HTTP': both(t.http) })
const all = table.reduce((x, y) => ({ kind: 'all', found: x.found + y.found, queries: [...x.queries, ...y.queries], database: [...x.database, ...y.database], planning: [...x.planning, ...y.planning], searched: [...x.searched, ...y.searched], http: [...x.http, ...y.http] }))
console.log(`round trip to Singapore during the run, p50 / p95 of ${trips.length}: ${both(trips)} ms, fastest ${Math.min(...trips).toFixed(0)} ms`)
console.log('milliseconds, p50 / p95')
console.table([...table, all].map(line))
