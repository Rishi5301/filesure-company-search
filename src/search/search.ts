// Reads what was typed, asks candidates.ts for possible companies, ranks them and says why each one is there.
import { type Database, findByCloseNumber, findByExactName, findByFacts, findByNumber, findByNumberPart, findByWords, findWords, type NameMatch } from './candidates.ts'
import {
  baseWords, clean, closeEnding, closeness, compareRank, differences, distance, isShort, joins, NUMBER_LENGTH, NUMBER_MISTAKES,
  numberText, rankName, splits, understand, wholeNumber,
} from './rules.ts'
import { passes } from './filters.ts'
import type { Company, CompanyPage, CountRow, FactCounts, Filters, Group, Hints, Kind, Match, ReadAs, Result, SearchResponse } from './types.ts'

export const MAX_QUERY = 200
export const MAX_WORD = 60
const MAX_WORDS = 20
const MIN_NUMBER_PART = 5

const MATCHES: Match[] = ['exact', 'ending', 'more-words', 'spelling'] // by the level from rankName

interface Reading { words: string[]; spacing: number; readAs: ReadAs[]; exact?: string }
/**
 * `rank` is a list of numbers compared from left to right; smaller is better. For a name, by position:
 *   0  typed state and year that fit, as 0, -1 or -2
 *   1  level: 0 same name, 1 same base name, 2 has more words, 3 misspelt
 *   2  0 current name, 1 previous name
 *   3  extra words in the name
 *   4  mistakes
 *   5  typed endings (Private, Limited, India) the name lacks
 *   6  1 when the name has India and it was not typed
 * Positions 1 to 6 come from rankName. Other searches use one number: mistakes for a close company number, 0 or 1 for
 * part of a number (1 when it is not the beginning), and 0 when all results are equal.
 */
interface Ranked {
  company: Company; rank: number[]; match: Match
  matchedName?: string; oldName?: string; readAs?: ReadAs[]; fits?: Result['fits']; differs?: Result['differs']
}

const nearby = (typed: string, vocabulary: string[], guess?: Parameters<typeof closeness>[2]) =>
  new Map(vocabulary.flatMap((w) => { const k = closeness(typed, w, guess); return k === null ? [] : [[w, k] as const] }))
const nearest = (options: Map<string, number>) => [...options].sort((a, b) => a[1] - b[1])[0]?.[0]

/** All words worth looking up for this text: as typed, neighbours joined, and halves of run-together words. */
const lookups = (words: string[]) => ({
  typed: [...words, ...joins(words).map((r) => r.used)].filter((w) => w.length <= MAX_WORD),
  exact: splits(words).flatMap((r) => r.halves),
})

async function byName(db: Database, all: string[], vocabulary: string[]) {
  const ends = new Set(all.filter((w) => !baseWords(w).length))
  const words = all.filter((w) => baseWords(w).length).filter((w) => {
    if (nearby(w, vocabulary).size) return true
    const ending = closeEnding(w)
    if (ending) ends.add(ending)
    return !ending
  })
  const best = new Map<string, Ranked>()
  if (!words.length) return { best, words }
  const known = new Set(vocabulary)
  const readings: Reading[] = [
    { words, spacing: 0, readAs: [] },
    // Without typos when one of the joined pieces is short: "manthan l" is not a misspelt "manthan".
    ...joins(words).map((r) => ({ words: r.words, spacing: 1, readAs: [{ typed: r.typed, used: r.used }], exact: r.short ? r.used : undefined })),
    ...splits(words).filter((r) => r.halves.every((h) => known.has(h))).map((r) => ({ words: r.words, spacing: 1, readAs: [{ typed: r.typed, used: r.used }] })),
  ]
  for (const reading of readings) {
    const options = reading.words.map((w) => nearby(w, vocabulary, w === reading.exact ? 'no' : reading.spacing ? 'typos' : undefined)) // sound is for words as typed
    if (options.some((o) => !o.size)) continue
    for (const found of await findByWords(db, options.map((o) => [...o.keys()]))) {
      const rank = rankName(options, ends, reading.spacing, found.matchedName, found.isCurrent)
      const { matchedName, isCurrent, ...company } = found satisfies NameMatch
      const before = best.get(company.companyNumber)
      if (!rank || (before && compareRank(before.rank, [0, ...rank]) <= 0)) continue
      const inName = baseWords(matchedName)
      const spelling = reading.words.flatMap((typed, i) => {
        const used = nearest(new Map([...options[i]!].filter(([w]) => inName.includes(w))))
        return used && !used.startsWith(typed) ? [{ typed, used }] : [] // the beginning of a word is not a mistake
      })
      const readAs = [...reading.readAs, ...spelling]
      const match = MATCHES[rank[0]!]!
      best.set(company.companyNumber, {
        company, rank: [0, ...rank], match: match === 'spelling' && !readAs.length ? 'beginning' : match, matchedName, oldName: isCurrent ? undefined : matchedName, readAs,
      })
    }
  }
  return { best, words }
}

export async function search(db: Database, typed: string, filters: Filters = {}): Promise<SearchResponse> {
  const { tryQueries, ...answer } = await find(db, typed, filters)
  // Offer all recognised words together, or else one by one, but only what finds something.
  for (const queries of tryQueries ?? []) {
    if (answer.tryInstead.length) break
    const tried = await Promise.all(queries.map(async (query) => ({ query, count: (await find(db, query, filters)).results.length })))
    answer.tryInstead = tried.filter((t) => t.count)
  }
  return answer
}

/** One search, without the suggestions. `tryQueries` holds what to try instead, best first. */
async function find(db: Database, typed: string, filters: Filters): Promise<SearchResponse & { tryQueries?: string[][] }> {
  const answer = (kind: Kind, ranked: Ranked[] = [], more: Partial<SearchResponse> = {}) => finish(kind, ranked, filters, more)
  const text = typed.trim()
  if (!/[\p{L}\p{N}]/u.test(text)) return answer('empty') // nothing, or only symbols
  const full = clean(text)
  if (text.length > MAX_QUERY || full.length > MAX_WORDS) return answer('too-long')

  const whole = wholeNumber(text)
  const held = whole ? await findByNumber(db, whole) : []
  if (held.length) return answer('number', held.map((company) => ({ company, rank: [0], match: 'number' as const })))

  // The full text as a name comes first; only then are a state, year or number read as hints.
  const facts = understand(text)
  const name = clean(facts.name.join(' '))
  const look = [lookups(full), lookups(name)]
  const vocabulary = await findWords(db, [...new Set(look.flatMap((l) => l.typed))], [...new Set(look.flatMap((l) => l.exact))])
  const { states, years, ignored } = facts
  const typedFacts = [...states.map((s) => s.toLowerCase()), ...years].join(' ')
  const fitsOf = (c: Company) => ({ state: states.includes(c.state), year: years.includes(c.incorporated.slice(0, 4)) })
  const hints = (companies: Company[]): Hints | null => {
    if (!typedFacts && !ignored.length) return null
    const count = (list: Company[]): FactCounts => {
      const fits = list.map(fitsOf)
      return { state: fits.filter((f) => f.state).length, year: fits.filter((f) => f.year).length, both: fits.filter((f) => f.state && f.year).length }
    }
    return { states, years, ignored, found: count(companies), hidden: count(companies.filter((c) => !passes(c, filters))) }
  }
  let found = await byName(db, full, vocabulary)
  if (found.best.size) return answer('name', [...found.best.values()], { nextWords: nextWords(found, vocabulary, '', filters) })

  if (name.length !== full.length) found = await byName(db, name, vocabulary) // otherwise it is the same search
  if (found.best.size) {
    const ranked = [...found.best.values()].map((r) => {
      const fits = fitsOf(r.company)
      return { ...r, fits, rank: [-(Number(fits.state) + Number(fits.year)), ...r.rank.slice(1)] }
    })
    return answer('name', ranked, { hints: hints(ranked.map((r) => r.company)), nextWords: nextWords(found, vocabulary, typedFacts, filters) })
  }

  const number = numberText(text)
  if (number && Math.abs(number.length - NUMBER_LENGTH) <= NUMBER_MISTAKES) {
    const close = (await findByCloseNumber(db, number)).map((company) => ({ company, match: 'number' as const, rank: [distance(number, company.companyNumber)] }))
      .filter((r) => r.rank[0]! <= NUMBER_MISTAKES)
      .map((r) => ({ ...r, differs: differences(number, r.company.companyNumber) }))
    if (close.length) return answer('number-close', close)
  } else if (number && number.length >= MIN_NUMBER_PART && number.length < NUMBER_LENGTH) {
    const part = await findByNumberPart(db, number)
    if (part.length) return answer('number-part', part.map((company) => ({ company, match: 'number' as const, rank: [company.companyNumber.startsWith(number) ? 0 : 1] })))
  }
  if (!found.words.length && typedFacts && !facts.labelled) {
    const either = await findByFacts(db, states, years)
    const ranked = either.map((company) => ({ company, match: 'facts' as const, rank: [0], fits: fitsOf(company) }))
      .filter((r) => (!states.length || r.fits.state) && (!years.length || r.fits.year))
    const parts = [...(states.length ? [states.join(' ').toLowerCase()] : []), ...(years.length ? [years.join(' ')] : [])]
    return { ...answer('facts', ranked, { hints: hints(either) }), tryQueries: !ranked.length && parts.length > 1 ? [parts] : [] }
  }
  if (number && !found.words.length) return answer(number.length < MIN_NUMBER_PART ? 'number-short' : 'number-none')
  if (found.words.length && found.words.every(isShort)) return answer('name-short')
  const known = [...new Set(found.words.filter((w) => !isShort(w)).flatMap((w) => nearest(nearby(w, vocabulary)) ?? []))]
  const withFacts = (words: string) => `${words} ${typedFacts}`.trim()
  return { ...answer('none'), tryQueries: !known.length ? [[typedFacts]]
    : known.join(' ') === found.words.join(' ') ? [known.map(withFacts)] : [[withFacts(known.join(' '))], known.map(withFacts)] }
}

/** Everything the company page shows, or null when we hold no such number. */
export async function companyPage(db: Database, address: string): Promise<CompanyPage | null> {
  const number = address.toUpperCase()
  const [company] = wholeNumber(number) === number ? await findByNumber(db, number) : []
  if (!company) return null
  const usedTodayBy = async (oldName: string) =>
    (await findByWords(db, baseWords(oldName).map((w) => [w]))).filter((c) => c.isCurrent && c.companyNumber !== number && sameWords(c.name, oldName))
      .map(({ matchedName, isCurrent, ...c }): Company => c).sort(byStatusAndAge)
  return {
    company,
    sameName: (await findByExactName(db, company.name)).filter((c) => c.companyNumber !== number).sort(byStatusAndAge),
    oldNames: await Promise.all(company.oldNames.map(async (name) => ({ name, usedTodayBy: await usedTodayBy(name) }))),
  }
}

/** Between equally relevant companies: Active first, then newest, then company number. */
const byStatusAndAge = (a: Company, b: Company) =>
  Number(b.status === 'Active') - Number(a.status === 'Active') || b.incorporated.localeCompare(a.incorporated) ||
  (a.companyNumber < b.companyNumber ? -1 : 1)

function nextWords(found: { best: Map<string, Ranked>; words: string[] }, vocabulary: string[], typedFacts: string, filters: Filters) {
  if (found.words.length !== 1) return []
  const typed = found.words[0]!
  const options = [...nearby(typed, vocabulary).keys()]
  const start = options.length === 1 ? options[0]! : typed // corrected, when there is only one way to read it
  const tally = new Map<string, number>()
  for (const { company } of found.best.values()) {
    if (!passes(company, filters)) continue
    // All names, because a company can match by its current and its old name, each leading to another word.
    const words = new Set<string>()
    for (const name of [company.name, ...company.oldNames]) {
      const others = baseWords(name).filter((w) => closeness(typed, w) === null)
      if (others.length < baseWords(name).length) others.forEach((w) => words.add(w))
    }
    for (const word of words) tally.set(word, (tally.get(word) ?? 0) + 1)
  }
  return [...tally].map(([word, count]) => ({ word, query: `${start} ${word} ${typedFacts}`.trim(), count }))
    .sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : 1))
}

/**
 * Puts results with the same base name together. Fitting companies stay ahead of the rest, so they get their own group.
 * After one typed word many names are equally close, so size decides and current or old does not.
 */
function group(ranked: Ranked[], oneWord: boolean): { groups: Group[]; of: (r: Ranked) => number } {
  const key = (r: Ranked) => `${r.rank[0]} ${baseWords(r.matchedName!).join(' ')}`
  const all = new Map<string, Ranked[]>()
  for (const r of ranked) all.set(key(r), [...(all.get(key(r)) ?? []), r]) // best first, so a group's first result is its best
  const best = (list: Ranked[]) => {
    const [fits, level, , extra, mistakes] = list[0]!.rank as [number, number, number, number, number]
    return oneWord ? [fits, level, extra, mistakes] : list[0]!.rank
  }
  const sorted = [...all].sort(([k, a], [l, b]) => compareRank(best(a), best(b)) || b.length - a.length || (k < l ? -1 : 1))
  const place = new Map(sorted.map(([k], i) => [k, i]))
  const groups = sorted.map(([, list]): Group => {
    const shared = new Map(list.filter((r) => !r.oldName && r.company.sameName > 1).map((r) => [r.company.name, r.company.sameName]))
    return {
      name: list[0]!.matchedName!.split(/\s+/).filter((w) => baseWords(w).length).join(' '),
      size: list.length, fits: Math.abs(list[0]!.rank[0]!),
      sharedNames: [...shared].map(([name, companies]) => ({ name, companies })).sort((a, b) => b.companies - a.companies || (a.name < b.name ? -1 : 1)),
    }
  })
  return { groups, of: (r) => place.get(key(r))! }
}

const sameWords = (a: string, b: string) => clean(a).join(' ') === clean(b).join(' ')

function finish(kind: Kind, ranked: Ranked[], filters: Filters, more: Partial<SearchResponse>): SearchResponse {
  ranked.sort((a, b) => compareRank(a.rank, b.rank) || byStatusAndAge(a.company, b.company))
  const everyone = ranked.map((r) => r.company)
  // Only what all the best results agree on: "in" could be Infra or Indrayani, so the page must not name one.
  const top = ranked.filter((r) => !compareRank(r.rank, ranked[0]!.rank))
  const readAs = (top[0]?.readAs ?? []).filter((a) => top.every((r) => r.readAs?.some((b) => a.typed === b.typed && a.used === b.used)))
  const counts = new Map<string, CountRow>()
  for (const { state, status } of everyone) {
    const row = counts.get(`${state}|${status}`) ?? { state, status, count: 0 }
    row.count++
    counts.set(`${state}|${status}`, row)
  }
  const shown = ranked.filter((r) => passes(r.company, filters))
  const { groups, of } = kind === 'name' ? group(shown, !!more.nextWords?.length) : { groups: [], of: () => null }
  let tier = 0
  const results = shown.map((r, i, list): Result => {
    if (i && compareRank(list[i - 1]!.rank, r.rank)) tier++
    return {
      ...r.company, tier, group: of(r), match: r.match, readAs: r.readAs ?? [], matchedOldName: r.oldName ?? null,
      oldNameUsedToday: !!r.oldName && everyone.some((c) => c.companyNumber !== r.company.companyNumber && sameWords(c.name, r.oldName!)),
      fits: r.fits ?? { state: false, year: false }, differs: r.differs ?? null,
    }
  })
  return {
    kind, results, groups, totalWithoutFilters: everyone.length, readAs, hints: null, tryInstead: [], nextWords: [],
    counts: [...counts.values()], ...more,
  }
}
