// The one production version of every text rule. The import uses it to fill search_name and word, and the search
// uses it to read what people type, so both always agree. No database code here.
// The tested reference is analysis/benchmark/rules.py; `npm run benchmark` checks that both give the same answers.

// Raise this when baseWords() or sound() changes: the search tables must then be rebuilt by running the import.
export const RULES_VERSION = '1'

const LEGAL = new Set(['private', 'limited'])
const ENDINGS = ['private', 'limited', 'india']
const SHORT = new Map([['pvt', 'private'], ['p', 'private'], ['ltd', 'limited']]) // a plain object would also "know" the word constructor
const ACCENTS = /[\u0300-\u036f]/g

const plain = (text: string) =>
  text.normalize('NFKD').replace(ACCENTS, '').toLowerCase().replace(/^\s*(m\/s|messrs)(\.\s*|\s+)/, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** "M/s Manthan Logistics (P) Ltd" -> manthan, logistics, private, limited */
export const clean = (text: string) => plain(text).split(' ').filter(Boolean).map((w) => SHORT.get(w) ?? w)

const isEnding = (word: string) => LEGAL.has(word) || word === 'india'

/** The words that identify a company: everything except the legal ending and India. */
export const baseWords = (name: string) => clean(name).filter((w) => !isEnding(w))
export const endings = (name: string) => new Set(clean(name).filter(isEnding))

/** Mistakes between two words: a letter added, missing or changed, or two neighbours swapped. */
export function distance(a: string, b: string): number {
  let before: number[] = []
  let last = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      let best = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, before[j - 2]! + 1)
      row.push(best)
    }
    before = last
    last = row
  }
  return last[b.length]!
}

/** Mistakes forgiven: none in 1 or 2 letters, 1 in up to 5, 2 in longer words. "India" and "Infra" are 2 apart. */
export const allowed = (word: string) => (isShort(word) ? 0 : word.length <= 5 ? 1 : 2)
/** Too short to guess at: must be the word itself or its beginning. */
export const isShort = (word: string) => word.length <= 2

/** Common Indian-English spelling choices reduced to one form: Zefirus and Zephyrus become the same. */
export function sound(word: string): string {
  for (const [from, to] of [['ph', 'f'], ['w', 'v'], ['ee', 'i'], ['oo', 'u'], ['y', 'i'], ['x', 'ks'], ['z', 'j'], ['ck', 'k'], ['q', 'k']] as const)
    word = word.replaceAll(from, to)
  return word.replace(/c(?!h)/g, 'k').replace(/(?<=[bdgjkpt])h/g, '').replaceAll('sh', 's').replace(/(.)\1+/g, '$1')
}

function typos(typed: string, word: string): number | null {
  if (Math.abs(typed.length - word.length) > 2) return null
  const d = distance(typed, word)
  return d <= Math.min(allowed(typed), allowed(word)) ? d : null
}

/** How far `typed` is from `word`: 0 same, 1-2 typos or a beginning, 3 only sounds alike, null no match. */
export function closeness(typed: string, word: string, guess: 'typos and sound' | 'typos' | 'no' = 'typos and sound'): number | null {
  const d = guess === 'no' ? (typed === word ? 0 : null) : typos(typed, word)
  if (d !== null) return d
  if (word.startsWith(typed)) return 1
  return guess === 'typos and sound' && !isShort(typed) && !isShort(word) && distance(sound(typed), sound(word)) <= 1 ? 3 : null
}

/** "pvte" or "limted": a misspelt ending. Only asked when the word is not close to any real name word. */
export function closeEnding(typed: string): string | null {
  const scored = ENDINGS.map((e) => [typos(typed, e), e] as const).filter((x) => x[0] !== null)
  return scored.sort((x, y) => x[0]! - y[0]!)[0]?.[1] ?? null
}

/** Other ways to read the spaces: "blue peak" as one word, "manthanlogistics" as two. */
export const joins = (words: string[]) =>
  words.slice(1).map((w, i) => ({ words: [...words.slice(0, i), words[i]! + w, ...words.slice(i + 2)], typed: `${words[i]} ${w}`, used: words[i]! + w,
    short: isShort(words[i]!) || isShort(w) }))
export const splits = (words: string[]) =>
  words.flatMap((w, i) =>
    Array.from({ length: Math.max(0, w.length - 5) }, (_, k) => [w.slice(0, k + 3), w.slice(k + 3)] as const).map((halves) => ({
      words: [...words.slice(0, i), ...halves, ...words.slice(i + 1)], typed: w, used: halves.join(' '), halves,
    })))

/**
 * How well a registered name fits the typed words. Smaller is better, compared from left to right:
 * level (0 same name, 1 same base name, 2 has more words, 3 misspelt), old name, extra words, mistakes,
 * typed endings the name lacks, India left out.
 */
export function rankName(options: Map<string, number>[], typedEndings: Set<string>, spacing: number, name: string, isCurrent: boolean): number[] | null {
  const left = baseWords(name)
  if (options.length > left.length) return null
  let mistakes = spacing
  for (const option of options) {
    const hit = left.filter((w) => option.has(w)).sort((x, y) => option.get(x)! - option.get(y)!)[0]
    if (hit === undefined) return null
    mistakes += option.get(hit)!
    left.splice(left.indexOf(hit), 1)
  }
  const has = endings(name)
  const missing = [...typedEndings].filter((e) => !has.has(e)).length
  const sameName = typedEndings.size > 0 && missing === 0 && has.size === typedEndings.size
  const level = mistakes ? 3 : left.length ? 2 : sameName ? 0 : 1
  return [level, isCurrent ? 0 : 1, left.length, mistakes, missing, has.has('india') && !typedEndings.has('india') ? 1 : 0]
}

export function compareRank(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!
  return 0
}

/** The code inside a company number -> state. */
export const STATES: Record<string, string> = {
  AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam', BR: 'Bihar', CH: 'Chandigarh',
  CT: 'Chhattisgarh', DD: 'Daman and Diu', DL: 'Delhi', DN: 'Dadra and Nagar Haveli', GA: 'Goa', GJ: 'Gujarat', HP: 'Himachal Pradesh',
  HR: 'Haryana', JH: 'Jharkhand', JK: 'Jammu and Kashmir', KA: 'Karnataka', KL: 'Kerala', LA: 'Ladakh', LD: 'Lakshadweep',
  MH: 'Maharashtra', ML: 'Meghalaya', MN: 'Manipur', MP: 'Madhya Pradesh', MZ: 'Mizoram', NL: 'Nagaland', OR: 'Odisha',
  PB: 'Punjab', PY: 'Puducherry', RJ: 'Rajasthan', SK: 'Sikkim', TG: 'Telangana', TN: 'Tamil Nadu', TR: 'Tripura',
  UP: 'Uttar Pradesh', UR: 'Uttarakhand', WB: 'West Bengal',
}
const STATE_NAMES = new Map([...Object.values(STATES).map((s) => [s.toLowerCase(), s] as const), ['tamilnadu', 'Tamil Nadu']])
const STATE_PATTERN = new RegExp(`\\b(${[...STATE_NAMES.keys()].join('|')})\\b`, 'g')
const LABEL = /\b(cin|company)\s*(no|number)\b|\bcin\b/g

/** Separates the name from extra facts: "manthan logistics kerala 2018" -> name, states, years, unused numbers. */
export function understand(text: string) {
  const states = new Set<string>()
  const unlabelled = plain(text).replace(LABEL, ' ')
  const words = unlabelled.replace(STATE_PATTERN, (s) => (states.add(STATE_NAMES.get(s)!), ' ')).split(' ').filter(Boolean)
  const numbers = [...new Set(words.filter((w) => /\d/.test(w)))]
  const years = numbers.filter((w) => /^(19|20)\d\d$/.test(w))
  return { name: words.filter((w) => !numbers.includes(w)), states: [...states], years, labelled: unlabelled !== plain(text), ignored: numbers.filter((w) => !years.includes(w)) }
}

// Letters and digits in their order, with any spaces or signs between them, and no digit straight after: that would be a typing mistake.
const NUMBER = new RegExp('A00000AA0000AAA000000'.replace(/./g, (c) => `${c === 'A' ? '[A-Z]' : '[0-9]'}[^A-Z0-9]*`) + '(?![0-9])')
const upper = (text: string) => text.normalize('NFKD').toUpperCase()
const compact = (text: string) => upper(text).replace(/[^A-Z0-9]/g, '')
/** A complete company number anywhere in the text. */
export const wholeNumber = (text: string) => { const found = NUMBER.exec(upper(text)); return found && compact(found[0]) }
/** What was typed, as a piece of a company number; null when it has no digit. */
export function numberText(text: string): string | null {
  const s = compact(text.toLowerCase().replace(LABEL, ' '))
  return /\d/.test(s) ? s : null
}
export const NUMBER_LENGTH = 21
export const NUMBER_MISTAKES = 2

/** Positions that differ between two texts, for highlighting. A swap marks both letters. */
export function differences(typed: string, actual: string): { typed: number[]; actual: number[] } {
  const d = Array.from({ length: typed.length + 1 }, (_, i) => Array.from({ length: actual.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)))
  const swap = (i: number, j: number) => i > 1 && j > 1 && typed[i - 1] === actual[j - 2] && typed[i - 2] === actual[j - 1]
  const at = (i: number, j: number) => d[i]![j]!
  for (let i = 1; i <= typed.length; i++)
    for (let j = 1; j <= actual.length; j++) {
      d[i]![j] = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + (typed[i - 1] === actual[j - 1] ? 0 : 1))
      if (swap(i, j)) d[i]![j] = Math.min(at(i, j), at(i - 2, j - 2) + 1)
    }
  const marks = { typed: [] as number[], actual: [] as number[] }
  let i = typed.length
  let j = actual.length
  while (i || j) {
    if (i && j && typed[i - 1] === actual[j - 1] && at(i, j) === at(i - 1, j - 1)) { i--; j-- }
    else if (swap(i, j) && at(i, j) === at(i - 2, j - 2) + 1) { marks.typed.unshift(i - 2, i - 1); marks.actual.unshift(j - 2, j - 1); i -= 2; j -= 2 }
    else if (i && j && at(i, j) === at(i - 1, j - 1) + 1) { marks.typed.unshift(--i); marks.actual.unshift(--j) }
    else if (j && at(i, j) === at(i, j - 1) + 1) marks.actual.unshift(--j)
    else marks.typed.unshift(--i)
  }
  return marks
}
