import type { ReactNode } from 'react'
import { database } from '../src/search/db.ts'
import { baseWords, endings, numberText } from '../src/search/rules.ts'
import { search } from '../src/search/search.ts'
import type { Filters as Choice, Result, SearchResponse } from '../src/search/types.ts'
import { Columns, CompanyNumber, CompanyRow } from './CompanyRow.tsx'
import { Filters } from './Filters.tsx'
import { companies, count } from './format.ts'
import { Icon } from './Icon.tsx'
import { searchLink } from './links.ts'
import { AppLink, PageHeading, TryAgain } from './Navigation.tsx'
import { MoreWords } from './MoreWords.tsx'
import { facts, hiddenByFilters, hintNotes, ignoredNote, nameMatches, sectionHeading, sharedName } from './words.ts'

interface Props { q: string; filters: Choice }

export async function Results({ q, filters }: Props) {
  let answer: SearchResponse
  try {
    answer = await search(database(), q, filters)
  } catch (e) {
    console.error('Search failed:', e)
    return (
      <Message title="The search did not work" text="Your search is still here. Please try again.">
        <TryAgain />
      </Message>
    )
  }
  if (!answer.totalWithoutFilters) return <NothingFound q={q} filters={filters} answer={answer} />
  if (answer.kind === 'number-close') return <CloseNumbers q={q} filters={filters} answer={answer} />
  return <Found q={q} filters={filters} answer={answer} />
}

function Message({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return <section className="message"><PageHeading announce={title}>{title}</PageHeading>{text && <p>{text}</p>}{children}</section>
}

function NothingFound({ q, filters, answer: { kind, hints, tryInstead } }: Props & { answer: SearchResponse }) {
  if (kind === 'empty') return <Message title="Type a company name or number" />
  if (kind === 'too-long') return <Message title="Use a shorter search" text="Up to 20 words and 200 characters." />
  if (kind === 'name-short') return <Message title="Try entering more of the company name" />
  // Only words such as India or Pvt Ltd, which hundreds of names share.
  if (kind === 'none' && !baseWords(q).length && endings(q).size) return <Message title="Add a word from the company's name" />
  if (kind === 'number-short') return <Message title="Type at least 5 characters of the company number" />
  if (kind === 'number-none') return <Message title="No match found for this company number" text="Check the number, or search by company name." />
  if (tryInstead.length) {
    const title = kind === 'facts' && hints ? `No company matches both ${hints.states.join(' or ')} and ${hints.years.join(' or ')}` : 'No company matches all of these words'
    return (
      <Message title={title} text="Try one of these:">
        <ul className="suggestions">
          {tryInstead.map((s) => <li key={s.query}><AppLink className="chip" href={searchLink(s.query, filters)}>{s.query} <small>{companies(s.count)}</small></AppLink></li>)}
        </ul>
      </Message>
    )
  }
  if (kind === 'facts' && hints) return <Message title={`No company ${facts(hints)}`} />
  return (
    <Message title={`No company found for “${q}”`}>
      <ul className="tips"><li>Check the spelling</li><li>Try one main word from the name</li><li>Try a previous name or the company number</li></ul>
    </Message>
  )
}

function CloseNumbers({ q, filters, answer: { results } }: Props & { answer: SearchResponse }) {
  const closest = results.filter((r) => r.tier === results[0]?.tier)
  const others = results.filter((r) => !closest.includes(r))
  const only = results.length === 1 ? results[0] : undefined
  const list = (some: Result[]) => <ul className="rows">{some.map((r) => <CompanyRow key={r.companyNumber} company={r} q={q} marked={r.differs?.actual} />)}</ul>
  return (
    <>
      <Message title="No exact match found for this company number"
        text={closest.length > 1 ? `${closest.length} companies are equally close. Compare them with the number you have.` : 'Check the number, or see if this is the company you meant.'}>
        <dl className="compare">
          <div><dt>You typed</dt><dd><CompanyNumber number={numberText(q) ?? ''} marked={only?.differs?.typed} /></dd></div>
          {only && <div><dt>This company</dt><dd><CompanyNumber number={only.companyNumber} marked={only.differs?.actual} /></dd></div>}
        </dl>
      </Message>
      {results.length > 0 && <Columns />}
      <h2>{closest.length > 1 ? 'Equally close' : 'Possible match'}</h2>
      {list(closest)}
      {others.length > 0 && <><h2>Less close</h2>{list(others)}</>}
    </>
  )
}

function Found({ q, filters, answer }: Props & { answer: SearchResponse }) {
  const { kind, results, totalWithoutFilters: all, readAs, hints, nextWords, counts } = answer
  const filtered = !!(filters.state || filters.status)
  const shown = filtered && results.length < all ? `${results.length} of ${companies(all)}` : companies(results.length)
  const about = kind === 'facts' && hints ? ` ${facts(hints)}` : ` for “${q}”`
  const notes = [
    ...readAs.map((r) => `You typed “${r.typed}”. We searched for “${r.used}”.`),
    ...(hints && kind === 'name' && results.length ? hintNotes(hints, all) : []),
    nameMatches(results),
    ...(hints && kind === 'facts' ? ignoredNote(hints) : []),
    kind === 'facts' && results.length > 1 ? 'Add part of a company name to narrow the list.' : '',
  ].filter(Boolean)

  return (
    <>
      <div className="bar">
        {results.length ? <PageHeading announce={shown + about}>{shown}<span className="about">{about}</span></PageHeading> : <PageHeading announce={hiddenByFilters(all)}>{hiddenByFilters(all)}</PageHeading>}
        {(all > 1 || filtered) && <Filters q={q} applied={filters} counts={counts} />}
      </div>
      {filtered && <AppliedFilters q={q} filters={filters} />}
      {notes.length > 0 && <div className="notes">{notes.map((note) => <p key={note}>{note}</p>)}</div>}
      {nextWords.length > 1 && !filtered && <MoreWords words={nextWords.map((w) => ({ ...w, href: searchLink(w.query, filters) }))} />}
      {results.length > 0 && (kind === 'name' ? <Groups q={q} filters={filters} answer={answer} /> : <Plain q={q} filters={filters} answer={answer} />)}
    </>
  )
}

function AppliedFilters({ q, filters }: Props) {
  return (
    <ul className="applied" aria-label="Filters in use">
      {filters.state && <li><AppLink className="chip" label={`Remove filter: ${filters.state}`} href={searchLink(q, { ...filters, state: undefined })}>{filters.state}<Icon name="close" /></AppLink></li>}
      {filters.status && <li><AppLink className="chip" label={`Remove filter: ${filters.status}`} href={searchLink(q, { ...filters, status: undefined })}>{filters.status}<Icon name="close" /></AppLink></li>}
      <li><AppLink className="text-link" href={searchLink(q)}>Clear filters</AppLink></li>
    </ul>
  )
}

/** A company number, part of one, or a state or year alone: one list. */
function Plain({ q, filters, answer: { kind, results } }: Props & { answer: SearchResponse }) {
  const typed = numberText(q) ?? '' // the search's own reading of it: without a label such as "CIN:"
  const marked = (number: string) => {
    if (kind === 'facts') return []
    const part = kind === 'number' ? number : typed
    return Array.from(part, (_, i) => number.indexOf(part) + i)
  }
  return (
    <>
      <Columns />
      {kind === 'number' && <h2>Exact company number match</h2>}
      {kind === 'number-part' && <h2>Company numbers containing “{typed}”</h2>}
      <ul className="rows">{results.map((r) => <CompanyRow key={r.companyNumber} company={r} q={q} filters={filters} marked={marked(r.companyNumber)} />)}</ul>
    </>
  )
}

/** Name searches: the search's groups, in its order. Sections appear when a typed state or year puts some companies first. */
function Groups({ q, filters, answer: { results, groups, hints } }: Props & { answer: SearchResponse }) {
  const names = new Set(groups.map((g) => g.name))
  const showNames = names.size > 1 && groups.some((g) => g.size > 1)
  const showSections = !!hints && groups.some((g) => g.fits > 0)
  const twoFacts = !!hints && hints.states.length > 0 && hints.years.length > 0
  const said = new Set<string>() // a group split by the typed year appears twice: explain its shared names once

  const label = (r: Result) => {
    if (!hints || !twoFacts || r.fits.state === r.fits.year) return undefined
    return r.fits.year ? `Matches your search year, ${r.incorporated.slice(0, 4)}` : `Matches your search state, ${r.state}`
  }

  return (
    <>
      {!showNames && groups.flatMap((g) => g.sharedNames).filter((s) => !said.has(s.name) && said.add(s.name)).map((s) => <p key={s.name} className="shared">{sharedName(s, filters)}</p>)}
      <Columns />
      {groups.map((group, i) => {
        const shared = showNames ? group.sharedNames.filter((s) => !said.has(s.name) && said.add(s.name)) : []
        return (
          <section key={i}>
            {showSections && hints && group.fits !== groups[i - 1]?.fits && <h2>{sectionHeading(group.fits, hints)}</h2>}
            {showNames && <h2 className={showSections ? 'minor' : undefined}>{group.name} <small>{count(group.size, 'company', 'companies')}</small></h2>}
            {shared.map((s) => <p key={s.name} className="shared">{sharedName(s, filters)}</p>)}
            <ul className="rows">
              {results.filter((r) => r.group === i).map((r) => <CompanyRow key={r.companyNumber} company={r} q={q} filters={filters} label={label(r)} />)}
            </ul>
          </section>
        )
      })}
    </>
  )
}
