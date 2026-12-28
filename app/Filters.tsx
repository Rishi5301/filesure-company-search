'use client'
// Two menus on a laptop, one button and a sheet on a phone. All counts come from the search's answer through filters.ts.
import { useRef, useState } from 'react'
import { choices, countFor } from '../src/search/filters.ts'
import type { CountRow, Filters as Choice } from '../src/search/types.ts'
import { companies } from './format.ts'
import { Icon } from './Icon.tsx'
import { searchLink } from './links.ts'
import { useNavigation } from './Navigation.tsx'

const FIELDS = [['state', 'State'], ['status', 'Status']] as const

export function Filters({ q, applied, counts }: { q: string; applied: Choice; counts: CountRow[] }) {
  const { go } = useNavigation()
  const sheet = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(applied) // the sheet's choices, until "Show" is pressed
  const inUse = FIELDS.filter(([key]) => applied[key]).length

  // A choice that would show nothing stays visible but cannot be picked, unless it is already picked.
  const options = (key: 'state' | 'status', filters: Choice) =>
    choices(counts, key, filters).map((o) => ({ ...o, disabled: !o.count && o.value !== filters[key] }))

  return (
    <>
      <div className="menus">
        {FIELDS.map(([key, label]) => (
          <div key={key}>
            <label htmlFor={`menu-${key}`}>{label}</label>
            <select id={`menu-${key}`} value={applied[key] ?? ''} onChange={(e) => go(searchLink(q, { ...applied, [key]: e.target.value || undefined }))}>
              <option value="">Any</option>
              {options(key, applied).map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.value} ({o.count})</option>)}
            </select>
          </div>
        ))}
      </div>

      <button type="button" className="open-filters" onClick={() => { setDraft(applied); sheet.current?.showModal() }}>
        <Icon name="filter" />Filters{inUse > 0 && ` (${inUse})`}
      </button>
      <dialog ref={sheet} className="sheet" aria-labelledby="filters-title" onClick={(e) => e.target === sheet.current && sheet.current.close()}>
        <form method="dialog" onSubmit={() => go(searchLink(q, draft))}>
          <div className="sheet-top">
            <h2 id="filters-title">Filters</h2>
            <button type="button" className="icon-button" aria-label="Close filters" onClick={() => sheet.current?.close()}><Icon name="close" /></button>
          </div>
          <div className="sheet-choices">
            {FIELDS.map(([key, label]) => (
              <fieldset key={key}>
                <legend>{label}</legend>
                {[{ value: '', count: 0, disabled: false }, ...options(key, draft)].map((o) => (
                  <label key={o.value}>
                    <input type="radio" name={key} value={o.value} checked={(draft[key] ?? '') === o.value} disabled={o.disabled}
                      onChange={() => setDraft({ ...draft, [key]: o.value || undefined })} />
                    <span>{o.value || 'Any'} {o.value && <small>{o.count}</small>}</span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <div className="sheet-end">
            <button type="button" onClick={() => setDraft({})}>Clear</button>
            <button type="submit" className="primary">Show {companies(countFor(counts, draft))}</button>
          </div>
        </form>
      </dialog>
    </>
  )
}
