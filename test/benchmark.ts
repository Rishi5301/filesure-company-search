// Runs every benchmark search through PostgreSQL and compares the answers with the experimental model
// (analysis/benchmark), group by group and in order. Writes the answers so run.py can score them:
//   npm run benchmark && python3 analysis/benchmark/run.py --results analysis/benchmark/postgres.json
import { readFile, writeFile } from 'node:fs/promises'
import pg from 'pg'
import { temporaryDatabase } from '../scripts/temporary-db.ts'
import { search } from '../src/search/search.ts'
import type { SearchResponse } from '../src/search/types.ts'

const at = (f: string) => new URL(`../analysis/benchmark/${f}`, import.meta.url)
const read = async (f: string) => JSON.parse(await readFile(at(f), 'utf8'))
const queries: Record<string, { q: string; filters?: Record<string, string> }[]> = await read('queries.json')
const model: Record<string, string[][][]> = (await read('candidate.json')).answers

// Differences we chose. Anything else is a failure. Also different, but not searched here: a state or year alone,
// words of 1 or 2 letters, and symbols only (see test/search.test.ts).
const CHOSEN: Record<string, string> = {
  'lakshadweep healthcare': 'the search knows every Indian state and territory, the model only the 10 in our data',
}

const groups = ({ results }: SearchResponse) => {
  const out: string[][] = []
  for (const r of results) (out[r.tier] ??= []).push(r.companyNumber)
  return out
}

const temporary = await temporaryDatabase()
const db = new pg.Pool({ connectionString: temporary.appUrl, max: 8 })
const answers: Record<string, string[][][]> = {}
const times: number[] = []
const different: string[] = []
let searches = 0
try {
  for (const [set, list] of Object.entries(queries)) {
    const mine: string[][][] = (answers[set] = [])
    let next = 0
    await Promise.all(Array.from({ length: 8 }, async () => {
      for (let i = next++; i < list.length; i = next++) {
        const { q, filters } = list[i]!
        const start = performance.now()
        mine[i] = groups(await search(db, q, filters))
        times.push(performance.now() - start)
      }
    }))
    list.forEach(({ q, filters }, i) => {
      searches++
      if (JSON.stringify(mine[i]) !== JSON.stringify(model[set]![i]) && !CHOSEN[q])
        different.push(`${set}: "${q}" ${filters ? JSON.stringify(filters) : ''}\n    model    ${JSON.stringify(model[set]![i]!.slice(0, 3))}\n    postgres ${JSON.stringify(mine[i]!.slice(0, 3))}`)
    })
  }
} finally {
  await db.end()
  await temporary.stop()
}
await writeFile(at('postgres.json'), JSON.stringify({ answers }))
times.sort((a, b) => a - b)
console.log(`${searches} searches, ${different.length} unexpectedly different from the model`)
console.log(different.slice(0, 30).join('\n'))
for (const [q, why] of Object.entries(CHOSEN)) console.log(`expected: "${q}" differs, because ${why}`)
console.log(`time per search with 8 at once on this computer: typical ${times[times.length >> 1]!.toFixed(1)} ms, slowest 5% ${times[Math.floor(times.length * 0.95)]!.toFixed(1)} ms`)
if (different.length) process.exitCode = 1
