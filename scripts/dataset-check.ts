// Two separate questions about a loaded database:
// - searchTablesMatch: true for any data. Were search_name and word built with the rules in today's code?
// - suppliedDataset: only for data/companies.csv, using the facts measured by analysis/explore_data.py.
import type { Database } from '../src/search/candidates.ts'
import { baseWords, sound } from '../src/search/rules.ts'

export async function searchTablesMatch(db: Database): Promise<string[]> {
  const names = (await db.query('select name, words from search_name')).rows
  const words = (await db.query('select word, sound from word')).rows
  const known = new Set(words.map((w) => w.word))
  const stale = [
    ...names.filter((n) => baseWords(n.name).join(' ') !== n.words.join(' ')).map((n) => `words of "${n.name}"`),
    ...names.filter((n) => baseWords(n.name).some((w) => !known.has(w))).map((n) => `a word of "${n.name}" is missing`),
    ...words.filter((w) => sound(w.word) !== w.sound).map((w) => `sound of "${w.word}"`),
  ]
  const orphans = (await db.query(`select (select count(*)::int from company c where not exists
      (select from search_name n where n.company_number = c.company_number and n.is_current and n.name = c.name)) as current,
    (select count(*)::int from old_name o where not exists
      (select from search_name n where n.company_number = o.company_number and not n.is_current and n.name = o.name)) as old`)).rows[0]
  if (orphans.current || orphans.old) stale.push(`${orphans.current} current and ${orphans.old} old names cannot be searched`)
  return stale.length ? [...stale.slice(0, 10), 'run the import again'] : []
}

const FACTS: [string, string, unknown][] = [
  ['companies', 'select count(*)::int from company', 600],
  ['old names', 'select count(*)::int from old_name', 90],
  ['names to search', 'select count(*)::int from search_name', 690],
  ['distinct words', 'select count(*)::int from word', 37],
  ['distinct current names', 'select count(distinct name)::int from company', 424],
  ['distinct base names', 'select count(distinct words)::int from search_name where is_current', 260],
  ['statuses', `select string_agg(status || ' ' || n, ', ' order by status) from (select status, count(*) n from company group by 1) s`,
    'Active 339, Amalgamated 91, Strike Off 85, Under Liquidation 85'],
  ['states', 'select count(distinct state)::int from company', 10],
  ['dates', `select min(incorporated) || ' to ' || max(incorporated) from company`, '1985-01-05 to 2024-12-17'],
  ['old names that are exactly a current name', 'select count(*)::int from old_name o where exists (select from company c where c.name = o.name)', 30],
]

export async function suppliedDataset(db: Database) {
  const out = []
  for (const [fact, sql, expected] of FACTS) {
    const found = Object.values((await db.query(sql)).rows[0])[0]
    out.push({ fact, expected, found, ok: found === expected })
  }
  return out
}
