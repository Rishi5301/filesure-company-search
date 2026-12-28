import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Header } from './Header.tsx'
import { type Params, readSearch, searchLink } from './links.ts'
import { Dims, AppLink } from './Navigation.tsx'
import { Results } from './Results.tsx'
import { SearchBox } from './SearchBox.tsx'

interface Props { searchParams: Promise<Params> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = readSearch(await searchParams)
  return q.trim() ? { title: q.trim().slice(0, 60), robots: { index: false } } : {}
}

export default async function Page({ searchParams }: Props) {
  const { q, filters } = readSearch(await searchParams)
  if (!q.trim()) return <Start />
  return (
    <>
      <Header q={q} />
      <main className="wide">
        <Dims className="results">
          {/* Shown on a first visit. Later searches keep the old results on screen until the new ones arrive. */}
          <Suspense fallback={<Loading />}><Results q={q} filters={filters} /></Suspense>
        </Dims>
      </main>
    </>
  )
}

const EXAMPLES = [
  ['A shared name', 'manthan logistics 2012'],
  ['A previous name', 'harbourly electricals'],
  ['A misspelt name', 'jaldara trading'],
  ['A company number', 'U16488TG1997PTC100685'],
] as const

function Start() {
  return (
    <div className="start">
      <Header />
      <main>
        <h1>Find the right company</h1>
        <p>Search by company name, previous name or company number. Even if you're unsure of the spelling.</p>
        <SearchBox />
        <h2>Try an example</h2>
        <ul className="examples">
          {EXAMPLES.map(([what, q]) => <li key={q}><AppLink href={searchLink(q)}><span>{what}</span><strong>{q}</strong></AppLink></li>)}
        </ul>
      </main>
    </div>
  )
}

function Loading() {
  return (
    <div className="loading">
      <p role="status">Searching…</p>
      <div aria-hidden="true">{[1, 2, 3, 4].map((n) => <div key={n}><i /><i /><i /></div>)}</div>
    </div>
  )
}
