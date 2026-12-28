'use client'
// Anything unexpected, such as a company page while the database is away. A failed search is handled in Results.tsx.
import { useSearchParams } from 'next/navigation'
import { Header } from './Header.tsx'
import { readSearch } from './links.ts'
import { PageHeading, useNavigation } from './Navigation.tsx'

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  const { waiting, run } = useNavigation()
  const { q } = readSearch(Object.fromEntries(useSearchParams()))
  return (
    <>
      <Header q={q} />
      <main className="wide">
        <section className="message">
          <PageHeading announce="This page did not load">This page did not load</PageHeading>
          <p>Please try again.</p>
          <button type="button" onClick={() => run(retry, 'Opening…')}>{waiting || 'Try again'}</button>
        </section>
      </main>
    </>
  )
}
