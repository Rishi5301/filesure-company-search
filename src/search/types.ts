// The exact shape of a search answer. The page is built against this file; nothing here depends on the database or on Next.js.

/** Every fact we hold about a company: enough for its own page. */
export interface Company {
  companyNumber: string
  name: string
  oldNames: string[]
  state: string
  status: string
  incorporated: string // YYYY-MM-DD
  paidUpCapitalInr: number
  /** Companies in the whole register with exactly this registered name, this one included. */
  sameName: number
}

export interface Filters { state?: string; status?: string }

/** How many matches have this state and status, before any filter. */
export interface CountRow { state: string; status: string; count: number }

export type Kind =
  | 'empty' // nothing typed, or only symbols
  | 'too-long'
  | 'none' // see tryInstead
  | 'name-short' // nothing found, and only words of 1 or 2 letters were typed: suggest typing more of the name
  | 'name' // results can still be empty when the filters hide them all: compare totalWithoutFilters
  | 'facts' // only a state, a year or both were typed: see SearchResponse
  | 'number' // exactly this company number
  | 'number-close' // no exact match; possible matches with the differences marked. Never open one automatically
  | 'number-part' // part of a company number
  | 'number-short' // fewer than 5 characters of a company number
  | 'number-none' // looks like a company number, and nothing is close

/** Why a company is in the results. `matchedOldName` says whether it was its old name that matched. */
export type Match =
  | 'exact' // the whole registered name
  | 'ending' // same name apart from Private, Limited or India, or no ending was typed
  | 'more-words' // has everything typed, and more words
  | 'beginning' // nothing misspelt, but at least one typed word is only the beginning of a word in the name: ma -> Manthan
  | 'spelling' // at least one correction, listed in the result's readAs. Also when another word is only a beginning
  | 'number' // the company number: exactly, closely or partly, as `kind` says
  | 'facts' // fits everything typed; `fits` says whether that was a state, a year or both

/** A correction: jaldara -> jaldhara, or blue peak -> bluepeak. Never the beginning of a word: ma -> manthan is not listed. */
export interface ReadAs { typed: string; used: string }

export interface Result extends Company {
  match: Match
  readAs: ReadAs[]
  /** The old name that matched, or null when the current name did. */
  matchedOldName: string | null
  /** For `matchedOldName`: another company has this name today. Pvt and Private, Ltd and Limited count as the same. */
  oldNameUsedToday: boolean
  /** Which typed state or year this company fits. */
  fits: { state: boolean; year: boolean }
  /** For number-close: positions to highlight in the typed and the real number. */
  differs: { typed: number[]; actual: number[] } | null
  /** Position in `groups`. Null for every result when `groups` is empty, because no name was typed. */
  group: number | null
  /** Results with the same tier are equally relevant; their order is Active, newest, company number. */
  tier: number
}

/** Companies whose matching name is the same apart from Private, Limited and India. */
export interface Group {
  name: string // "Manthan Logistics"
  size: number
  /** How many of the typed state and year these companies fit. Fitting companies form their own group, placed first. */
  fits: number
  /** Exact names used by several companies, counted over the whole register. Skips companies matched by an old name. */
  sharedNames: { name: string; companies: number }[]
}

export interface FactCounts { state: number; year: number; both: number }

/** A state, year or other number typed with a name or alone. Selected filters win over these. */
export interface Hints {
  states: string[]
  years: string[]
  /** Other numbers, which we did not use. */
  ignored: string[]
  /** Companies that fit, before the filters, and how many of those the filters hide. */
  found: FactCounts
  hidden: FactCounts
}

/** query is the complete search to run; count is exactly how many companies it will show with the same filters. */
export interface Suggestion { query: string; count: number }

export interface CompanyPage {
  company: Company
  /** Others with exactly this name. */
  sameName: Company[]
  oldNames: { name: string; usedTodayBy: Company[] }[]
}

/**
 * For kind "facts" (kerala, 2012, kerala 2012):
 * - results: companies that fit everything typed. Two states or two years mean either one; a state and a year mean both.
 * - match is "facts" and fits says what each company fits. groups is empty, and all results share one tier.
 * - hints.found counts companies in the whole register: in the state, in the year, and in both.
 * - totalWithoutFilters counts those that fit everything typed, before the filters.
 * - When no company fits both, results is empty, hints.found still has each count, and tryInstead offers each fact alone.
 */
export interface SearchResponse {
  kind: Kind
  /** Best first. To show groups: go through `groups` and take the results with that group number, in this order. */
  results: Result[]
  /** Filled for kind "name" when there are results, otherwise empty. For one typed word: largest first, then alphabetical. */
  groups: Group[]
  /** Matches before the filters. Minus results.length, this is how many the filters hide. */
  totalWithoutFilters: number
  /** Spelling corrections that all the best results share. A result can have others of its own. */
  readAs: ReadAs[]
  hints: Hints | null
  /** When nothing fits everything typed: searches that do find something. */
  tryInstead: Suggestion[]
  /**
   * For one typed word: words that complete the name, largest first.
   * A count can be 1 or 2 more than the group's size: a company whose current and old name both match is shown once.
   */
  nextWords: (Suggestion & { word: string })[]
  /** All matches before the filters, by state and status. Add them up with countFor and choices in filters.ts. */
  counts: CountRow[]
}
