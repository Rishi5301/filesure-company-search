import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, test } from 'node:test'
import pg from 'pg'
import { temporaryDatabase } from '../scripts/temporary-db.ts'
import { differences } from '../src/search/rules.ts'
import { companyPage, MAX_QUERY, search } from '../src/search/search.ts'
import { choices, countFor } from '../src/search/filters.ts'
import type { Filters } from '../src/search/types.ts'

let temporary: Awaited<ReturnType<typeof temporaryDatabase>>
let db: pg.Pool
before(async () => {
  temporary = await temporaryDatabase()
  db = new pg.Pool({ connectionString: temporary.appUrl }) // the read-only role, as in the app
})
after(async () => { await db.end(); await temporary.stop() })
const find = (q: string, f?: Filters) => search(db, q, f)

test('every hand-written case gives exactly the expected groups', async () => {
  const cases = JSON.parse(await readFile(new URL('../analysis/benchmark/cases.json', import.meta.url), 'utf8'))
  assert.equal(cases.length, 61)
  for (const { typed, filters, expected } of cases) {
    if (typed === '2012') continue // decided later: a year alone lists its companies, tested below
    const groups: string[][] = []
    for (const r of (await find(typed, filters)).results) (groups[r.tier] ??= []).push(r.companyNumber)
    assert.deepEqual(groups.map((g) => g.sort()), expected, typed)
  }
})

test('says which kind of answer it is', async () => {
  const kinds = {
    '': 'empty', '   ': 'empty', ['a'.repeat(MAX_QUERY + 1)]: 'too-long', ['a '.repeat(50)]: 'too-long',
    'manthan logistics': 'name', U16488TG1997PTC100685: 'number', U16488TG1997PTC100686: 'number-close', TG1997: 'number-part',
    '12': 'number-short', 'cin 2012': 'number-short', U16488TG1997PTC999999: 'number-none', asdfgh: 'none', 'pvt ltd': 'none', 'kaveriya agro': 'none', 'कावेरी': 'none',
    '...': 'empty', '& -': 'empty', '2012': 'facts', kerala: 'facts', 'kerala pvt ltd': 'facts', qq: 'name-short', 'qq x': 'name-short', 'manthan qq': 'none',
  }
  for (const [typed, kind] of Object.entries(kinds)) assert.equal((await find(typed)).kind, kind, typed.slice(0, 30))
})

test('explains an old-name match, and that another company uses the name today', async () => {
  const { results } = await find('Harbourly Electricals Private Limited')
  assert.equal(results[0]!.matchedOldName, null)
  const old = results.find((r) => r.companyNumber === 'U16488TG1997PTC100685')!
  assert.deepEqual([old.name, old.matchedOldName, old.oldNameUsedToday, old.sameName], ['Manthan Logistics Private Limited', 'Harbourly Electricals Private Limited', true, 5])
  assert.equal((await find('everline foods')).results[0]!.oldNameUsedToday, false)
})

test('says what it read differently', async () => {
  assert.deepEqual((await find('kaveri tradng')).readAs, [{ typed: 'tradng', used: 'trading' }])
  assert.deepEqual((await find('blue peak infra')).readAs, [{ typed: 'blue peak', used: 'bluepeak' }])
  assert.deepEqual((await find('manthan logistics')).readAs, [])
})

test('a typed year or state is explained, and a selected filter wins', async () => {
  const year = await find('manthan logistics 2012')
  assert.deepEqual([year.results.length, year.results[0]!.companyNumber, year.results[0]!.fits.year, year.results[1]!.fits.year], [7, 'U36240MH2012PTC125756', true, false])
  assert.deepEqual((await find('manthan logistics 123456')).hints!.ignored, ['123456'])
  const hidden = await find('manthan logistics 2012', { state: 'Telangana' })
  assert.deepEqual([hidden.results.length, hidden.totalWithoutFilters, hidden.hints!.found, hidden.hints!.hidden], [2, 7, { state: 0, year: 1, both: 0 }, { state: 0, year: 1, both: 0 }])
  assert.equal((await find('manthan logistics punjab')).results.length, 7) // a real state we have no company in
})

test('filters that hide everything still report how many they hide', async () => {
  const r = await find('bluepeak infra', { state: 'Kerala' })
  assert.deepEqual([r.kind, r.results.length, r.totalWithoutFilters], ['name', 0, 3])
  assert.deepEqual(choices(r.counts, 'state', { state: 'Kerala' }), [{ value: 'Kerala', count: 0 }, { value: 'Rajasthan', count: 1 }, { value: 'Tamil Nadu', count: 1 }, { value: 'West Bengal', count: 1 }])
})

test('every suggested count equals what the suggestion finds', async () => {
  const words = (await db.query('select word from word')).rows.map((r) => r.word as string)
  const typed = [...words, ...words.map((w) => w.slice(0, 1)), ...words.map((w) => w.slice(0, 3)), ...words.map((w) => w.slice(0, 2) + w.slice(3)), 'manthan 2012', 'foods kerala 1997']
  for (const filters of [{}, { status: 'Active' }])
    for (const q of typed)
      for (const next of (await find(q, filters)).nextWords) assert.equal((await find(next.query, filters)).results.length, next.count, `${q} -> ${next.query}`)
  assert.equal((await find('kaveri')).nextWords[0]!.query, 'kaveriya chemicals')
  assert.equal((await find('manthan 2012')).nextWords[0]!.query, 'manthan logistics 2012')
  assert.deepEqual((await find('kaveriya agro')).tryInstead, [{ query: 'kaveriya', count: 28 }, { query: 'agro', count: 59 }])
  assert.deepEqual((await find('manthan logistcs mumbai')).tryInstead, [{ query: 'manthan logistics', count: 7 }])
  assert.deepEqual((await find('kaveriya agro 2012')).tryInstead[0], { query: 'kaveriya 2012', count: 28 })
  assert.deepEqual((await find('asdfgh kerala')).tryInstead.map((t) => t.query), ['kerala'])
})

test('a close company number marks what differs', async () => {
  const { results } = await find('U16488TG1997PTC10O658')
  assert.deepEqual(results.map((r) => [r.companyNumber, r.differs]), [['U16488TG1997PTC100685', { typed: [17, 19, 20], actual: [17, 19, 20] }]])
  assert.deepEqual(differences('ABD', 'ABCD'), { typed: [], actual: [2] })
  assert.deepEqual(differences('ABXC', 'ABC'), { typed: [2], actual: [] })
})

test('equally relevant companies: Active, then newest', async () => {
  const { results } = await find('kaveriya trading')
  assert.deepEqual(results.map((r) => [r.tier, r.status, r.incorporated]), [
    [0, 'Active', '2024-10-02'], [0, 'Active', '1993-05-02'], [0, 'Strike Off', '2019-05-11'], [0, 'Under Liquidation', '2011-08-08'], [0, 'Strike Off', '1985-04-04'],
    [1, 'Strike Off', '2003-11-25']])
})

test('groups hold every result once, largest first for one word, in the order of the next words', async () => {
  const both: string[] = []
  const words = (await db.query('select word from word')).rows.map((r) => r.word)
  for (const word of words) {
    const { groups, results, nextWords } = await find(word)
    groups.forEach((g, i) => {
      assert.equal(results.filter((r) => r.group === i).length, g.size, `${word}: ${g.name}`)
    })
    assert.equal(groups.reduce((n, g) => n + g.size, 0), results.length)
    // Same order as the next words, unless a company matches by both its names: it is in one group but counts for two words.
    const twice = nextWords.reduce((n, w) => n + w.count, 0) - results.length
    if (twice) both.push(`${word} ${twice}`)
    else assert.deepEqual(groups.map((g) => g.name.toLowerCase().split(' ').filter((w) => w !== word).join()), nextWords.map((n) => n.word), word)
  }
  assert.deepEqual(both.sort(), ['agro 2', 'chemicals 2', 'foods 2', 'healthcare 1', 'infra 1', 'logistics 1', 'nilgirica 1', 'software 1', 'textiles 2'])
  const { groups, results } = await find('manthan logistics')
  assert.deepEqual([groups, results.map((r) => r.match)],
    [[{ name: 'Manthan Logistics', size: 7, fits: 0, sharedNames: [{ name: 'Manthan Logistics Private Limited', companies: 5 }] }], Array(7).fill('ending')])
  // Three companies are here by an old name. Their own current names are shared too, but are not this group's.
  const old = await find('harbourly electricals', { state: 'Kerala' })
  assert.ok(old.results.every((r) => r.matchedOldName && r.sameName > 1))
  assert.deepEqual(old.groups.map((g) => g.sharedNames), [[]])
})

test('companies that fit the typed year come before the rest, in groups too', async () => {
  const { groups, results } = await find('manthan 2023')
  const order = groups.flatMap((_, i) => results.filter((r) => r.group === i)).map((r) => r.fits.year)
  assert.ok(order.includes(true) && order.includes(false))
  assert.equal(order.lastIndexOf(true) < order.indexOf(false), true)
})

test('a misspelt full name still puts a current name before an old one', async () => {
  const { groups, results } = await find('harborly electricals')
  assert.deepEqual(groups.map((g) => g.name), ['Harbourly Electricals'])
  const old = results.map((r) => !!r.matchedOldName)
  assert.ok(old.includes(true) && old.lastIndexOf(false) < old.indexOf(true))
})

test('each result says why it matched', async () => {
  const why = async (q: string) => (await find(q)).results.map((r) => r.match)[0]
  assert.deepEqual([await why('Manthan Logistics Private Limited'), await why('manthan logistics'), await why('manthan'), await why('mantan logistics'), await why('U16488TG1997PTC100685')],
    ['exact', 'ending', 'more-words', 'spelling', 'number'])
  assert.deepEqual([await why('ma'), await why('kaveri'), await why('manthan logi'), await why('kaveri tradng'), await why('jaldara'), await why('blue peak')],
    ['beginning', 'beginning', 'beginning', 'spelling', 'spelling', 'spelling'])
  for (const q of ['ma', 'kaveri', 'manthan logi']) assert.ok(await find(q).then((r) => !r.readAs.length && r.results.every((x) => !x.readAs.length)), q)
  assert.deepEqual((await find('mantan logistics')).results[0]!.readAs, [{ typed: 'mantan', used: 'manthan' }])
})

test('a state or year alone lists the companies that fit, and both together only those fitting both', async () => {
  const kerala = await find('kerala')
  assert.equal(kerala.results.length, (await db.query(`select from company where state = 'Kerala'`)).rowCount)
  assert.ok(kerala.results.every((r) => r.state === 'Kerala' && r.fits.state && r.match === 'facts'))
  const year = (await find('2012')).results
  assert.ok(year.length > 0 && year.every((r) => r.incorporated.startsWith('2012') && r.fits.year))
  const both = await find('kerala 2012')
  assert.ok(both.results.length > 0 && both.results.every((r) => r.fits.state && r.fits.year))
  assert.equal(both.results.length, both.hints!.found.both)
  const none = await find('punjab 2012')
  assert.deepEqual([none.kind, none.results.length, none.hints!.found.state, none.tryInstead.map((t) => t.query)], ['facts', 0, 0, ['2012']])
})

test('a state and a year from different companies: both first, as equals, each saying what it fits', async () => {
  const { results, hints } = await find('manthan logistics kerala 1997')
  assert.deepEqual(results.slice(0, 3).map((r) => [r.tier, r.companyNumber, r.fits]), [
    [0, 'U16488TG1997PTC100685', { state: false, year: true }], [0, 'U10105KL2018PLC137675', { state: true, year: false }], [1, 'U10578RJ2006PTC147813', { state: false, year: false }]])
  assert.deepEqual(hints!.found, { state: 1, year: 1, both: 0 })
})

test('one or two letters match words exactly or by their beginning, never by guessing', async () => {
  const brands = async (q: string) => [...new Set((await find(q)).results.flatMap((r) => (r.matchedOldName ?? r.name).toLowerCase().split(' ')))]
  for (const q of ['m', 'ma', 'k']) for (const r of (await find(q)).results)
    assert.ok((r.matchedOldName ?? r.name).toLowerCase().split(' ').some((w) => w.startsWith(q)), `${q}: ${r.name}`)
  assert.ok((await brands('ma')).includes('manthan'))
  assert.deepEqual((await find('manthan l')).groups.map((g) => g.name), ['Manthan Logistics'])
  assert.deepEqual((await find('in')).readAs, []) // Infra or Indrayani
  assert.deepEqual((await find('manthan logistics a')).tryInstead, [{ query: 'manthan logistics', count: 7 }])
  assert.equal((await find('m anthan logistics')).results.length, 7)
})

test('the company page has namesakes and who uses its old names today', async () => {
  const page = (await companyPage(db, 'U80635KL2019PTC169733'))!
  assert.deepEqual([page.company.name, page.sameName.length], ['Vasundhra Healthcare Private Limited', page.company.sameName - 1])
  assert.deepEqual(page.oldNames.map((o) => [o.name, o.usedTodayBy.length > 0]), [['Harbourly Electricals Pvt Ltd', true]])
  assert.ok(page.oldNames[0]!.usedTodayBy.every((c) => c.name === 'Harbourly Electricals Private Limited'))
  for (const bad of ['U16488TG1997PTC999999', 'nonsense', '', '\u0000']) assert.equal(await companyPage(db, bad), null)
  assert.equal((await companyPage(db, 'u80635kl2019ptc169733'))?.company.companyNumber, 'U80635KL2019PTC169733') // an address typed in lower case
})

test('a group number always points at a real group, or is null when there are no groups', async () => {
  const seen = new Set<string>()
  for (const q of ['manthan', 'manthan 2012', 'manthan logistics', 'ma', 'kerala', '2012', 'kerala 2012', 'punjab 2012', 'U16488TG1997PTC100685', 'U16488TG1997PTC100658', 'TG1997', '12', 'U16488TG1997PTC999999', 'asdfgh', 'qq', '', 'a'.repeat(201)])
    for (const filters of [{}, { status: 'Active' }, { state: 'Nowhere' }]) {
      const { kind, groups, results } = await find(q, filters)
      seen.add(kind)
      if (!groups.length) assert.ok(results.every((r) => r.group === null), q)
      else assert.deepEqual(groups.map((_, i) => results.filter((r) => r.group === i).length), groups.map((g) => g.size), q)
      assert.equal(groups.length > 0, kind === 'name' && results.length > 0, q)
      if (groups.length) assert.equal(groups.reduce((n, g) => n + g.size, 0), results.length, q)
    }
  assert.equal(seen.size, 11) // every kind
})

test('"Show N companies" equals what the search then shows, for every pair of filters', async () => {
  const of = async (column: string) => ['', 'Nowhere', ...(await db.query(`select distinct ${column} v from company`)).rows.map((r) => r.v as string)]
  const [states, statuses] = [await of('state'), await of('status')]
  for (const q of ['manthan', 'manthan logistics 2012', 'harbourly electricals', 'kerala', '2012', 'TG1997', 'U16488TG1997PTC100658', 't', 'kaveriya agro']) {
    const { counts, totalWithoutFilters } = await find(q)
    assert.equal(countFor(counts, {}), totalWithoutFilters, q)
    for (const state of states)
      for (const status of statuses) {
        const shown = await find(q, { state, status })
        assert.equal(countFor(counts, { state, status }), shown.results.length, `${q} ${state} ${status}`)
        assert.deepEqual(shown.counts, counts) // the same table whatever is selected
      }
  }
})

test('a filter menu keeps choices with no matches, above all the selected one, so it can be cleared', async () => {
  const { counts, totalWithoutFilters } = await find('manthan logistics')
  const filters = { state: 'Kerala', status: 'Active' } // the only Kerala one is Amalgamated
  const zero = (key: 'state' | 'status') => choices(counts, key, filters).filter((c) => !c.count).map((c) => c.value)
  assert.deepEqual([zero('state'), zero('status')], [['Kerala', 'Maharashtra'], ['Active']])
  assert.deepEqual(choices(counts, 'status', { status: 'Strike Off' }).find((c) => c.value === 'Strike Off'), { value: 'Strike Off', count: 0 }) // in no match at all
  assert.equal(countFor(counts, {}), totalWithoutFilters)
})

test('odd input never breaks it', async () => {
  const odd = [`'; drop table company; --`, '%', '_____', '\\', '100%', '\u0000abc', '🙂 manthan', 'ｍａｎｔｈａｎ logistics', 'mánthan logistics', '12345678901234567890', 'x'.repeat(200), `${'ab'.repeat(80)} infra`, 'U'.repeat(21), 'a1 b2 c3 d4', 'constructor']
  for (const q of odd) await find(q)
  assert.equal((await find('mánthan logistics')).results.length, 7)
  assert.equal((await find('manthan')).results.length > 0, true)
})

test('pasted text: full-width digits, no space after "M/s.", a year typed twice', async () => {
  const wide = (text: string) => text.replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0))
  assert.equal((await find(wide('U16488TG1997PTC100685'))).kind, 'number')
  assert.equal((await find('M/s.Manthan Logistics Pvt.Ltd.')).results[0]?.match, 'exact')
  assert.deepEqual((await find('1997 1997')).hints?.years, ['1997'])
})

test('a company number with an extra digit is close, not exact, unless a space sets the digit apart', async () => {
  const extra = await find('U16488TG1997PTC1006855')
  assert.equal(extra.kind, 'number-close')
  assert.equal(extra.results[0]?.companyNumber, 'U16488TG1997PTC100685')
  assert.equal((await find('U16488 TG 1997 PTC 100685 2012')).kind, 'number')
  assert.equal((await find('Manthan LogisticsU16488TG1997PTC100685Active')).kind, 'number')
})

test('"tamilnadu" is Tamil Nadu, alone and with a name', async () => {
  for (const [short, full] of [['tamilnadu', 'tamil nadu'], ['Manthan TamilNadu 1997', 'manthan tamil nadu 1997']] as const) {
    const [a, b] = [await find(short), await find(full)]
    assert.ok(a.results.length && a.hints?.found.state)
    assert.deepEqual(a, b)
  }
})
