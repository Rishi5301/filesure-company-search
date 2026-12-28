// The address holds the whole search, so every link and form builds it here.
import type { Filters } from '../src/search/types.ts'

export type Params = Record<string, string | string[] | undefined>

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ''

export function readSearch(params: Params): { q: string; filters: Filters } {
  return { q: first(params.q), filters: { state: first(params.state) || undefined, status: first(params.status) || undefined } }
}

function address(path: string, q: string, filters: Filters) {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (filters.state) params.set('state', filters.state)
  if (filters.status) params.set('status', filters.status)
  return params.size ? `${path}?${params}` : path
}

export const searchLink = (q: string, filters: Filters = {}) => address('/', q, filters)
/** Carries the search along, so the company page can link back to the same results. */
export const companyLink = (number: string, q = '', filters: Filters = {}) => address(`/company/${number}`, q, filters)
