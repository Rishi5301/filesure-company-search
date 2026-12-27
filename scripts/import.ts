// Loads a company file. Every row is checked first; any problem stops the import with nothing written.
// These checks hold for any file of this kind. Facts about the supplied 600 rows live in dataset-check.ts.
import { createHash } from 'node:crypto'
import type { ClientBase } from 'pg'
import { baseWords, clean, RULES_VERSION, sound, STATES } from '../src/search/rules.ts'
import { MAX_WORD } from '../src/search/search.ts'

const COLUMNS = ['company_number', 'name', 'old_name', 'state', 'incorporated', 'status', 'paid_up_capital_inr'] as const
type Row = Record<(typeof COLUMNS)[number], string>
export const STATUSES = ['Active', 'Amalgamated', 'Strike Off', 'Under Liquidation'] // the same list as in db/migrations
const LOCK = 7_204_611 // any fixed number: two imports asking for the same one cannot run together

/** Rows of a CSV file, with quoted fields. Returns the line each row starts on. */
export function parseCsv(text: string): { line: number; cells: string[] }[] {
  const rows: { line: number; cells: string[] }[] = []
  let cells: string[] = [], cell = '', quoted = false, line = 1, start = 1
  const endRow = () => {
    cells.push(cell)
    if (cells.length > 1 || cells[0]) rows.push({ line: start, cells })
    cells = []; cell = ''
  }
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const c = text[i]!
    if (c === '\n') line++
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (c === '"' && !cell) quoted = true
    else if (c === ',') { cells.push(cell); cell = '' }
    else if (c === '\n') { endRow(); start = line }
    else if (c !== '\r') cell += c
  }
  endRow()
  if (quoted) throw new ImportError([`line ${start}: a quoted field is never closed`])
  return rows
}

export class ImportError extends Error {
  problems: string[]
  constructor(problems: string[]) {
    super(`Import stopped, nothing was changed. ${problems.length} problem(s):\n` + problems.slice(0, 50).map((p) => `  ${p}`).join('\n'))
    this.problems = problems
  }
}

function realDate(s: string) {
  const d = new Date(`${s}T00:00:00Z`)
  return /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s)
}

export function checkFile(text: string): Row[] {
  const [head, ...body] = parseCsv(text)
  if (head?.cells.join() !== COLUMNS.join()) throw new ImportError([`line 1: the columns must be ${COLUMNS.join(', ')}`])
  const problems: string[] = []
  const lines = new Map<string, number>()
  const today = new Date().toISOString().slice(0, 10)
  const rows = body.map(({ line, cells }) => {
    const bad = (what: string) => problems.push(`line ${line}: ${what}`)
    const row = Object.fromEntries(COLUMNS.map((c, i) => [c, cells[i] ?? ''])) as Row
    if (cells.length !== COLUMNS.length) { bad(`has ${cells.length} fields instead of ${COLUMNS.length}`); return row }
    for (const c of COLUMNS) if (row[c] !== row[c].trim()) bad(`${c} has a space at the start or end`)

    const number = /^[A-Z]\d{5}([A-Z]{2})(\d{4})([A-Z]{3})\d{6}$/.exec(row.company_number)
    if (!number) bad(`"${row.company_number}" is not a company number`)
    const first = lines.get(row.company_number)
    if (first) bad(`company number ${row.company_number} is already on line ${first}`)
    else lines.set(row.company_number, line)

    for (const c of ['name', 'old_name'] as const) {
      if (c === 'old_name' && !row[c]) continue
      if (!baseWords(row[c]).length) bad(`${c} "${row[c]}" has no word that identifies the company`)
      if (clean(row[c]).some((w) => w.length > MAX_WORD)) bad(`${c} has a word longer than ${MAX_WORD} letters`)
    }
    if (row.old_name === row.name) bad('old_name is the same as name')
    if (!STATUSES.includes(row.status)) bad(`unknown status "${row.status}"`)
    if (!Object.values(STATES).includes(row.state)) bad(`unknown state "${row.state}"`)
    if (!realDate(row.incorporated)) bad(`"${row.incorporated}" is not a real date (YYYY-MM-DD)`)
    else if (row.incorporated > today) bad(`incorporated ${row.incorporated} is in the future`)
    if (!/^\d{1,15}$/.test(row.paid_up_capital_inr)) bad(`paid_up_capital_inr "${row.paid_up_capital_inr}" is not a whole number of rupees`)

    if (number) {
      const [, state, year, type] = number
      if (STATES[state!] !== row.state) bad(`the company number says ${STATES[state!] ?? state}, the state column ${row.state}`)
      if (!row.incorporated.startsWith(year!)) bad(`the company number says ${year}, the date ${row.incorporated}`)
      const isPrivate = clean(row.name).includes('private')
      if ((type === 'PTC' && !isPrivate) || (type === 'PLC' && isPrivate)) bad(`the company number says ${type}, the name "${row.name}"`)
    }
    return row
  })
  if (!rows.length) problems.push('the file has no companies')
  if (problems.length) throw new ImportError(problems)
  return rows
}

export interface Summary { companies: number; oldNames: number; words: number; added: number; updated: number; removed: number; oldNamesAdded: number; oldNamesRemoved: number }
export interface Options {
  allowRemovals?: boolean
  /** Asked after everything is loaded but before it is committed. Returning false undoes it all. */
  confirm?: (summary: Summary) => Promise<boolean>
}

/** Needs a direct connection with the owner role. Searches keep seeing the old data until the commit. */
export async function importCompanies(db: ClientBase, text: string, options: Options = {}): Promise<Summary> {
  const rows = checkFile(text)
  await db.query('begin')
  try {
    const lock = await db.query('select pg_try_advisory_xact_lock($1) as free', [LOCK]) // released by commit or rollback
    if (!lock.rows[0].free) throw new ImportError(['another import is running; try again when it has finished'])
    const summary = await load(db, rows, options)
    await db.query('insert into import_log (file_sha256, rules_version, companies, old_names) values ($1, $2, $3, $4)',
      [createHash('sha256').update(text).digest('hex'), RULES_VERSION, summary.companies, summary.oldNames])
    if (options.confirm && !(await options.confirm(summary))) throw new ImportError(['not confirmed'])
    await db.query('commit')
    return summary
  } catch (e) {
    await db.query('rollback')
    throw e
  }
}

async function load(db: ClientBase, rows: Row[], { allowRemovals }: Options): Promise<Summary> {
  const numbers = rows.map((r) => r.company_number)
  const missing = await db.query('select company_number, name from company where company_number <> all($1) order by 1', [numbers])
  if (missing.rows.length && !allowRemovals) {
    throw new ImportError(missing.rows.map((r) => `${r.company_number} ${r.name} is in the database but not in the file`)
      .concat('to delete these companies, run again with --allow-removals'))
  }
  await db.query('delete from company where company_number <> all($1)', [numbers])

  const changed = await db.query(
    `insert into company as c (company_number, name, state, incorporated, status, paid_up_capital_inr)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::date[], $5::text[], $6::bigint[])
     on conflict (company_number) do update set name = excluded.name, state = excluded.state, incorporated = excluded.incorporated,
       status = excluded.status, paid_up_capital_inr = excluded.paid_up_capital_inr
     where (c.name, c.state, c.incorporated, c.status, c.paid_up_capital_inr) is distinct from
       (excluded.name, excluded.state, excluded.incorporated, excluded.status, excluded.paid_up_capital_inr)
     returning (xmax = 0) as added`, // xmax is 0 only for a row that was not there before
    [numbers, ...(['name', 'state', 'incorporated', 'status', 'paid_up_capital_inr'] as const).map((c) => rows.map((r) => r[c]))])

  const renamed = rows.filter((r) => r.old_name)
  const old = [renamed.map((r) => r.company_number), renamed.map((r) => r.old_name)]
  const oldGone = await db.query(
    'delete from old_name where (company_number, name) not in (select * from unnest($1::text[], $2::text[]))', old)
  const oldNew = await db.query('insert into old_name select * from unnest($1::text[], $2::text[]) on conflict do nothing', old)

  // DELETE, not TRUNCATE: truncating would block every search until the commit.
  await db.query('delete from search_name')
  await db.query('delete from word')
  const names = [...rows.map((r) => ({ number: r.company_number, name: r.name, current: true })),
    ...renamed.map((r) => ({ number: r.company_number, name: r.old_name, current: false }))]
  await db.query(
    `insert into search_name (company_number, name, is_current, words)
     select number, name, current, string_to_array(words, ' ') from unnest($1::text[], $2::text[], $3::boolean[], $4::text[]) n(number, name, current, words)`,
    [names.map((n) => n.number), names.map((n) => n.name), names.map((n) => n.current), names.map((n) => baseWords(n.name).join(' '))])
  const words = [...new Set(names.flatMap((n) => baseWords(n.name)))]
  await db.query('insert into word select * from unnest($1::text[], $2::text[])', [words, words.map(sound)])

  const { rows: [count] } = await db.query(`select (select count(*)::int from company) companies, (select count(*)::int from old_name) old_names,
    (select count(*)::int from search_name where is_current) current_names, (select count(*)::int from search_name where not is_current) former_names`)
  if (count.companies !== rows.length || count.current_names !== rows.length || count.old_names !== renamed.length || count.former_names !== renamed.length)
    throw new ImportError([`the database does not match the file after loading: ${JSON.stringify(count)}`])

  const added = changed.rows.filter((r) => r.added).length
  return {
    companies: rows.length, oldNames: renamed.length, words: words.length, added, updated: changed.rows.length - added,
    removed: missing.rows.length, oldNamesAdded: oldNew.rowCount ?? 0, oldNamesRemoved: oldGone.rowCount ?? 0,
  }
}
