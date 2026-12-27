// The one place that says which companies a filter keeps. The search uses it, and so can the page, in the browser:
// it can count for choices the user has not applied yet, with no request and no search logic of its own.
import type { CountRow, Filters } from './types.ts'

/** An empty or missing filter keeps everything. */
export const passes = (c: { state: string; status: string }, f: Filters) => (!f.state || c.state === f.state) && (!f.status || c.status === f.status)

/** How many companies these filters would show: the N in "Show N companies". */
export const countFor = (rows: CountRow[], filters: Filters) => rows.reduce((n, r) => n + (passes(r, filters) ? r.count : 0), 0)

/** One filter's menu: each choice, and what it would show while the other filter stays. Choices that would show nothing are kept, with 0. */
export function choices(rows: CountRow[], key: 'state' | 'status', filters: Filters): { value: string; count: number }[] {
  const selected = filters[key] ? [filters[key]] : [] // listed even when no match has it, so the menu can show what is applied
  return [...new Set([...rows.map((r) => r[key]), ...selected])].sort().map((value) => ({ value, count: countFor(rows, { ...filters, [key]: value }) }))
}
