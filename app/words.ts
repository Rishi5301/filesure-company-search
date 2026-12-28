// The sentences above the results. They only put the search's own facts into words: nothing is counted or decided here.
import type { Filters, Group, Hints, SearchResponse } from '../src/search/types.ts'
import { count } from './format.ts'

const either = (list: string[]) => list.join(' or ')

/** "in Kerala", "incorporated in 2012" or both. */
export function facts({ states, years }: Hints) {
  return [states.length && `in ${either(states)}`, years.length && `incorporated in ${either(years)}`].filter(Boolean).join(', ')
}

export const hiddenByFilters = (n: number) => `${count(n, 'matching company is', 'matching companies are')} hidden by your filters`

/** What the typed state and year did, for a search that also has a name. `all` counts every match, also those hidden by filters. */
export function hintNotes({ states, years, ignored, found, hidden }: Hints, all: number): string[] {
  const state = either(states)
  const year = either(years)
  const notes: string[] = []
  if (found.state && found.year && !found.both) notes.push(`None of them matches both ${state} and ${year}.`)
  if (states.length && !found.state) notes.push(`${all === 1 ? 'This company is not' : 'None of them is'} in ${state}.`)
  if (years.length && !found.year) notes.push(`${all === 1 ? 'This company was not' : 'None of them was'} incorporated in ${year}.`)
  const hide = (n: number, where: string) => n && notes.push(`${count(n, 'company', 'companies')} ${where} ${n === 1 ? 'is' : 'are'} hidden by your filters.`)
  if (found.both) hide(hidden.both, `in ${state} from ${year}`)
  else {
    hide(hidden.state, `in ${state}`)
    hide(hidden.year, `from ${year}`)
  }
  return [...notes, ...ignoredNote({ ignored })]
}

/** Other numbers, such as the day and month of a typed date. */
export const ignoredNote = ({ ignored }: Pick<Hints, 'ignored'>) =>
  ignored.length ? [`We did not use ${either(ignored.map((n) => `“${n}”`))} in this search.`] : []

/** The heading over companies that fit this many of the typed facts. */
export function sectionHeading(fits: number, { states, years }: Hints): string {
  const both = states.length > 0 && years.length > 0
  if (fits === 2) return `Matches your search state and year, ${either(states)} and ${either(years)}`
  if (fits === 1) return both ? 'Matches part of your search' : states.length ? `Matches your search state, ${either(states)}` : `Matches your search year, ${either(years)}`
  return both ? 'Other results' : states.length ? 'Other states' : 'Other years'
}

/** While a filter is on, say that the number counts every company, not only the ones shown. */
export const sharedName = ({ name, companies: n }: Group['sharedNames'][number], filters: Filters) =>
  filters.state || filters.status ? `${n} companies in the full dataset share the exact name ${name}` : `${n} share the exact name ${name}`

export function nameMatches(results: SearchResponse['results']) {
  const previous = results.filter((r) => r.matchedOldName).length
  return previous ? `${count(results.length - previous, 'current-name match', 'current-name matches')} · ${count(previous, 'previous-name match', 'previous-name matches')}` : ''
}

