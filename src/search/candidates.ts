// The only file that knows the data lives in PostgreSQL. It returns possible answers; rules.ts and search.ts decide.
// Each query casts a net at least as wide as the rules, so nothing the rules accept is lost here.
//
// When the data grows (see task.md):
// - findWords checks every distinct word. With many more words, add pg_trgm indexes on word and sound and replace the
//   two distance conditions with `w.word % l.typed or w.sound % l.sound`. Nothing outside this file changes.
// - findByWords and findByFacts have no LIMIT, on purpose. Before adding one, SQL must sort by the same rank as search.ts and count the
//   full total; otherwise the best company can be cut off before it is ever ranked.
import { allowed, NUMBER_MISTAKES, sound } from './rules.ts'
import type { Company } from './types.ts'

export interface Database {
  query(sql: string, values?: unknown[]): Promise<{ rows: any[] }>
}

// The date is read as text: the driver would turn it into a local-time Date and could shift it by a day.
const COMPANY = `c.company_number as "companyNumber", c.name, c.state, c.status, c.incorporated::text as incorporated,
  c.paid_up_capital_inr::float8 as "paidUpCapitalInr",
  array(select o.name from old_name o where o.company_number = c.company_number order by o.name) as "oldNames",
  (select count(*)::int from company s where s.name = c.name) as "sameName"`

/** Known words that may be what was typed, plus any of `exact` that exist. */
export async function findWords(db: Database, typed: string[], exact: string[]): Promise<string[]> {
  if (!typed.length && !exact.length) return []
  // Two swapped letters are one mistake for us but two for PostgreSQL, hence twice the allowance.
  const { rows } = await db.query(
    `select w.word from word w where w.word = any($4) or exists (
       select from unnest($1::text[], $2::int[], $3::text[]) l(typed, slack, sound)
       where levenshtein_less_equal(w.word, l.typed, l.slack) <= l.slack
          or levenshtein_less_equal(w.sound, l.sound, 2) <= 2
          or starts_with(w.word, l.typed))`,
    [typed, typed.map((w) => 2 * allowed(w)), typed.map(sound), exact])
  return rows.map((r) => r.word)
}

export type NameMatch = Company & { matchedName: string; isCurrent: boolean }

/** Every name, current or old, that has at least one word from each list. */
export async function findByWords(db: Database, slots: string[][]): Promise<NameMatch[]> {
  const where = slots.map((_, i) => `n.words && $${i + 1}::text[]`).join(' and ')
  return (await db.query(`select ${COMPANY}, n.name as "matchedName", n.is_current as "isCurrent"
    from search_name n join company c using (company_number) where ${where}`, slots)).rows
}

/** Companies in one of these states, or incorporated in one of these years. */
export async function findByFacts(db: Database, states: string[], years: string[]): Promise<Company[]> {
  return (await db.query(`select ${COMPANY} from company c
    where c.state = any($1::text[]) or extract(year from c.incorporated) = any($2::int[])`, [states, years])).rows
}

export async function findByExactName(db: Database, name: string): Promise<Company[]> {
  return (await db.query(`select ${COMPANY} from company c where c.name = $1`, [name])).rows
}

export async function findByNumber(db: Database, number: string): Promise<Company[]> {
  return (await db.query(`select ${COMPANY} from company c where c.company_number = $1`, [number])).rows
}

export async function findByNumberPart(db: Database, part: string): Promise<Company[]> {
  return (await db.query(`select ${COMPANY} from company c where position($1 in c.company_number) > 0`, [part])).rows
}

export async function findByCloseNumber(db: Database, typed: string): Promise<Company[]> {
  return (await db.query(`select ${COMPANY} from company c where levenshtein_less_equal(c.company_number, $1, $2) <= $2`,
    [typed, 2 * NUMBER_MISTAKES])).rows
}
