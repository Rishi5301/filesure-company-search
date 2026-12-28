import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { after, before, test } from 'node:test'
import pg from 'pg'
import { readerProblems, searchTablesMatch, suppliedDataset } from '../scripts/dataset-check.ts'
import { checkFile, importCompanies, ImportError, parseCsv, STATUSES } from '../scripts/import.ts'
import { migrate } from '../scripts/migrate.ts'
import { chooseTarget } from '../scripts/target.ts'
import { CSV, temporaryDatabase } from '../scripts/temporary-db.ts'
import { search } from '../src/search/search.ts'

let temporary: Awaited<ReturnType<typeof temporaryDatabase>>
let owner: pg.Client
let app: pg.Client
let csv: string
before(async () => {
  csv = await readFile(CSV, 'utf8')
  temporary = await temporaryDatabase()
  owner = new pg.Client(temporary.ownerUrl)
  app = new pg.Client(temporary.appUrl)
  await owner.connect()
  await app.connect()
})
after(async () => { await owner.end(); await app.end(); await temporary.stop() })

const HEAD = 'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr'
const GOOD = 'U63241UP2023PTC100000,Chandika Textiles Private Limited,,Uttar Pradesh,2023-07-22,Strike Off,14200000'
const everything = async () => (await owner.query(`select md5(string_agg(t::text, '|' order by t::text)) as h from (
  select c::text t from company c union all select o::text from old_name o union all select n::text from search_name n union all select w::text from word w) x`)).rows[0].h

test('the supplied file loads with every known fact', async () => {
  for (const f of await suppliedDataset(app)) assert.equal(f.found, f.expected, f.fact)
  assert.deepEqual(await searchTablesMatch(app), [])
})

test('importing the same file again changes nothing', async () => {
  const before = await everything()
  const s = await importCompanies(owner, csv)
  assert.deepEqual([s.added, s.updated, s.removed, s.oldNamesAdded, s.oldNamesRemoved], [0, 0, 0, 0, 0])
  assert.equal(await everything(), before)
})

test('each kind of bad row is named with its line, and nothing is written', async () => {
  const bad: [string, string, RegExp][] = [
    ['U63241UP2023PTC100000', 'U63241UP2023PTC10000', /line 2: .*not a company number/],
    ['Uttar Pradesh', 'Uttar Pradsh', /unknown state/],
    ['Uttar Pradesh', 'Kerala', /number says Uttar Pradesh, the state column Kerala/],
    ['2023-07-22', '2023-02-30', /not a real date/],
    ['2023-07-22', '2022-07-22', /number says 2023, the date 2022/],
    ['Strike Off', 'Struck Off', /unknown status/],
    ['14200000', '-5', /whole number/],
    ['14200000', '1.5', /whole number/],
    ['Chandika Textiles Private Limited', 'Private Limited', /no word that identifies/],
    ['Chandika Textiles Private Limited', 'Chandika Textiles Limited', /number says PTC/],
    ['Chandika Textiles Private Limited', ' Chandika Textiles Private Limited', /space at the start/],
    ['Limited,,', 'Limited,Chandika Textiles Private Limited,', /same as name/],
    [',14200000', '', /has 6 fields/],
  ]
  const before = await everything()
  for (const [from, to, message] of bad) await assert.rejects(importCompanies(owner, `${HEAD}\n${GOOD.replace(from, to)}\n`), message)
  await assert.rejects(importCompanies(owner, `${HEAD}\n${GOOD}\n${GOOD}\n`), /line 3: .* already on line 2/)
  await assert.rejects(importCompanies(owner, `name,state\n${GOOD}\n`), /columns must be/)
  await assert.rejects(importCompanies(owner, `${HEAD}\n`), /no companies/)
  assert.equal(await everything(), before)
})

test('all problems are listed at once', () => {
  assert.throws(() => checkFile(csv.replace('Uttar Pradesh', 'Nowhere').replace('1988-03-18', 'soon')), (e: ImportError) => e.problems.length >= 2 && /line 3/.test(e.message))
})

test('quoted fields, commas, Windows line ends and a byte-order mark are read correctly', () => {
  assert.deepEqual(parseCsv('\ufeffa,"b, ""c"""\r\nd,\r\n').map((r) => r.cells), [['a', 'b, "c"'], ['d', '']])
})

test('a company missing from the file stops the import unless removal is allowed', async () => {
  const lines = csv.trim().split('\n')
  const fewer = [lines[0], ...lines.slice(2)].join('\n')
  await assert.rejects(importCompanies(owner, fewer), /U63241UP2023PTC100000 .* not in the file/)
  assert.equal((await importCompanies(owner, fewer, { allowRemovals: true })).removed, 1)
  assert.equal((await search(app, 'U63241UP2023PTC100000')).kind, 'number-none')
  assert.equal((await importCompanies(owner, csv)).added, 1)
})

test('a renamed company is found by its new and old name; searches see it only after the commit', async () => {
  const renamed = csv.replace('Chandika Textiles Private Limited,,', 'Meghdoot Textiles Private Limited,Chandika Textiles Private Limited,')
  const s = await importCompanies(owner, renamed, {
    confirm: async () => {
      assert.equal((await search(app, 'meghdoot')).results.length, 0) // another connection, mid-import: old data, not blocked
      assert.equal((await search(app, 'chandika textiles')).results[0]!.matchedOldName, null)
      return true
    },
  })
  assert.deepEqual([s.updated, s.oldNamesAdded], [1, 1])
  assert.equal((await search(app, 'megdoot textiles')).results[0]!.companyNumber, 'U63241UP2023PTC100000')
  assert.equal((await search(app, 'chandika textiles')).results.at(-1)!.matchedOldName, 'Chandika Textiles Private Limited')
  assert.deepEqual([(await importCompanies(owner, csv)).oldNamesRemoved], [1])
})

test('a refused confirmation undoes everything', async () => {
  const before = await everything()
  await assert.rejects(importCompanies(owner, csv.replace('Strike Off', 'Active'), { confirm: async () => false }), /not confirmed/)
  assert.equal(await everything(), before)
})

test('two imports cannot run together', async () => {
  const second = new pg.Client(temporary.ownerUrl)
  await second.connect()
  try {
    await importCompanies(owner, csv, { confirm: async () => { await assert.rejects(importCompanies(second, csv), /another import is running/); return true } })
    await importCompanies(second, csv) // free again afterwards
  } finally { await second.end() }
})

test('the app role can read, cannot write, and is cut off after 3 seconds', async () => {
  for (const sql of ['delete from company', `update company set status = 'Active'`, 'insert into word values (1, 1)', 'truncate word', 'create table x (a int)'])
    await assert.rejects(app.query(sql), /permission denied/, sql)
  assert.deepEqual(await readerProblems(owner), [])
  await owner.query('grant update on word to app_reader')
  assert.deepEqual(await readerProblems(owner), ['it can change word'])
  await owner.query('revoke update on word from app_reader')
  const start = performance.now()
  await assert.rejects(app.query('select pg_sleep(10)'), /statement timeout/)
  assert.ok(performance.now() - start < 4000)
})

test('the database itself refuses bad data, and a file of any size is fine', async () => {
  const add = (n: string, capital: number) => owner.query(`insert into company values ($1, 'A', 'Goa', 'Active', '2020-01-01', $2)`, [n, capital])
  await assert.rejects(add('nonsense', 1), /check constraint/)
  await assert.rejects(add('L12345GA2020PLC123456', -1), /check constraint/)
  await assert.rejects(owner.query(`update company set status = 'Closed'`), /company_status_check/)
  const { rows: [{ rule }] } = await owner.query(`select pg_get_constraintdef(oid) as rule from pg_constraint where conname = 'company_status_check'`)
  assert.deepEqual([...rule.matchAll(/'([^']+)'/g)].map((m) => m[1]), STATUSES) // the import and the database must agree
  const small = await temporaryDatabase({ load: false })
  const db = new pg.Client(small.ownerUrl)
  await db.connect()
  try {
    await importCompanies(db, `${HEAD}\nL12345GA2020PLC123456,Sunrise Boats Limited,,Goa,2020-01-01,Active,100000\n`)
    assert.equal((await search(db, 'sunrise bots')).results.length, 1)
    assert.equal((await suppliedDataset(db)).some((f) => f.ok), false) // the 600-row facts are a separate check
  } finally { await db.end(); await small.stop() }
})

test('equally close company numbers share a tier (made-up companies: no two in the supplied data are that alike)', async () => {
  const small = await temporaryDatabase({ load: false })
  const db = new pg.Client(small.ownerUrl)
  await db.connect()
  try {
    const row = (end: string, name: string, year: string) => `U12345GA2020PTC1234${end},${name} Private Limited,,Goa,2020-0${year}-01,Active,100000`
    await importCompanies(db, [HEAD, row('56', 'Sunrise Boats', '1'), row('57', 'Moonlight Tiles', '2'), row('66', 'Starfish Paints', '3')].join('\n'))
    const { kind, results } = await search(db, 'U12345GA2020PTC123458')
    assert.equal(kind, 'number-close')
    assert.deepEqual(results.map((r) => [r.companyNumber.slice(-2), r.tier, r.group, r.differs!.actual]), [['57', 0, null, [20]], ['56', 0, null, [20]], ['66', 1, null, [19, 20]]])
  } finally { await db.end(); await small.stop() }
})

test('search tables built with other rules are detected', async () => {
  await owner.query(`update word set sound = 'x' where word = 'agro'`)
  assert.match((await searchTablesMatch(app)).join(), /sound of "agro"/)
  await importCompanies(owner, csv)
  assert.deepEqual(await searchTablesMatch(app), [])
})

test('migrations: nothing pending after a run, and they can be undone and reapplied', async () => {
  const small = await temporaryDatabase({ load: false })
  try {
    assert.deepEqual(await migrate(small.ownerUrl), [])
    assert.equal((await migrate(small.ownerUrl, { direction: 'down', count: 2 })).length, 2)
    assert.deepEqual(await migrate(small.ownerUrl, { dryRun: true }), ['0001_tables', '0002_read_only_role'])
    assert.equal((await migrate(small.ownerUrl)).length, 2)
  } finally { await small.stop() }
})

test('an owner without superuser rights, as on Neon, can run every migration, import, and undo it all', async () => {
  const small = await temporaryDatabase({ load: false })
  const superuser = new pg.Client(small.ownerUrl)
  await superuser.connect()
  try {
    await migrate(small.ownerUrl, { direction: 'down', count: 2 })
    await superuser.query(`create role neondb_owner login createrole createdb password 'local'`)
    await superuser.query('create database neondb owner neondb_owner')
    const url = small.ownerUrl.replace('owner:', 'neondb_owner:').replace('/companies', '/neondb')
    assert.equal((await migrate(url)).length, 2)
    const db = new pg.Client(url)
    await db.connect()
    await importCompanies(db, csv)
    assert.deepEqual(await readerProblems(db), [])
    await db.query(`alter role app_reader password 'replaced'`) // it has the right to, because it made the role
    await db.end()
    assert.equal((await migrate(url, { direction: 'down', count: 2 })).length, 2)
    assert.equal((await superuser.query(`select from pg_roles where rolname = 'app_reader'`)).rowCount, 0)
  } finally { await superuser.end(); await small.stop() }
})

test('production without a person: only the exact approved plan goes ahead', async () => {
  const small = await temporaryDatabase({ load: false })
  const db = new pg.Client(small.ownerUrl)
  await db.connect()
  try {
    await migrate(small.ownerUrl, { direction: 'down', count: 2 }) // leaves the empty history table
    const run = (...args: string[]) => {
      const env = { ...process.env, PRODUCTION_DIRECT_URL: small.ownerUrl }
      const done = spawnSync('node', ['--import', 'tsx', 'scripts/db.ts', ...args, '--production'], { env, encoding: 'utf8' })
      return { code: done.status, text: done.stdout + done.stderr }
    }
    const count = async (what: string) => (await db.query(`select count(*)::int as n from ${what}`)).rows[0].n
    const both = '0001_tables, 0002_read_only_role', full = '600 added, 0 updated, 0 removed, 90 old names added, 0 old names removed'

    for (const plan of [[], ['--plan', ''], ['--plan', '0001_tables'], ['--plan', 'production']]) assert.equal(run('migrate', ...plan).code, 1, `${plan}`)
    assert.equal(await count('pgmigrations'), 0)
    assert.equal(run('migrate', '--plan', both).code, 0)
    const again = run('migrate', '--plan', both) // nothing is waiting any more, so this plan is wrong
    assert.equal(again.code, 1)
    assert.match(again.text, /Real plan: +nothing/)
    assert.equal(run('migrate', '--plan', '').code, 0)

    for (const plan of [[], ['--plan', full.replace('600', '599')]]) assert.equal(run('import', ...plan).code, 1, `${plan}`)
    assert.equal(await count('company'), 0)
    assert.equal(run('import', '--plan', full).code, 0)
    assert.equal(await count('company'), 600)
    assert.equal(run('import', '--plan', full).code, 1) // nothing left to add
    assert.equal(run('check').code, 0)
  } finally { await db.end(); await small.stop() }
})

test('production is never the default', () => {
  const env = { DEVELOPMENT_DIRECT_URL: 'postgres://u@dev.example/x', PRODUCTION_DIRECT_URL: 'postgres://u@prod.example/x' }
  assert.equal(chooseTarget(false, env).host, 'dev.example')
  assert.equal(chooseTarget(true, env).host, 'prod.example')
  assert.throws(() => chooseTarget(true, { DEVELOPMENT_DIRECT_URL: env.DEVELOPMENT_DIRECT_URL }), /PRODUCTION_DIRECT_URL is not set/)
  assert.throws(() => chooseTarget(false, { ...env, PRODUCTION_DIRECT_URL: env.DEVELOPMENT_DIRECT_URL }), /same database/)
  assert.throws(() => chooseTarget(false, { DEVELOPMENT_DIRECT_URL: 'postgres://u@dev-pooler.example/x' }), /direct address/)
})
