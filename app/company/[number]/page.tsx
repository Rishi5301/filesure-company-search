import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { database } from '../../../src/search/db.ts'
import { companyPage } from '../../../src/search/search.ts'
import { Columns, CompanyNumber, CompanyRow, Status } from '../../CompanyRow.tsx'
import { CopyButton } from '../../CopyButton.tsx'
import { count, date, rupees } from '../../format.ts'
import { Header } from '../../Header.tsx'
import { Icon } from '../../Icon.tsx'
import { type Params, readSearch, searchLink } from '../../links.ts'
import { AppLink, Dims, PageHeading } from '../../Navigation.tsx'

interface Props { params: Promise<{ number: string }>; searchParams: Promise<Params> }

const load = cache((number: string) => companyPage(database(), number)) // the title and the page share one query

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load((await params).number)
  return { title: found ? `${found.company.name}, ${found.company.companyNumber}` : 'Company not found', robots: { index: false } }
}

export default async function Page({ params, searchParams }: Props) {
  const found = await load((await params).number)
  if (!found) notFound()
  const { company, sameName, oldNames } = found
  const { q, filters } = readSearch(await searchParams)
  return (
    <>
      <Header q={q} />
      <main className="wide company">
        <Dims>
          <AppLink className="back" href={searchLink(q, filters)}><Icon name="left" />{q ? `Back to results for “${q}”` : 'Search companies'}</AppLink>
          <PageHeading>{company.name}</PageHeading>
          <p className="fictional">This company is fictional.</p>
          <dl className="facts">
            <div><dt>Incorporated</dt><dd><time dateTime={company.incorporated}>{date(company.incorporated)}</time></dd></div>
            <div><dt>State</dt><dd>{company.state}</dd></div>
            <div className="number-fact"><dt>Company number</dt><dd><CompanyNumber number={company.companyNumber} /><CopyButton text={company.companyNumber} label="Company number" /></dd></div>
            <div><dt>Status</dt><dd><Status status={company.status} /></dd></div>
            <div><dt>Paid-up capital</dt><dd>{rupees(company.paidUpCapitalInr)}</dd></div>
          </dl>

          {oldNames.length > 0 && <h2>{oldNames.length > 1 ? 'Previous names' : 'Previous name'}</h2>}
          {oldNames.map(({ name, usedTodayBy }) => (
            <section key={name}>
              <p className="previous-name">{name}</p>
              {usedTodayBy.length > 0 && (
                <>
                  <p>{usedTodayBy.length === 1 ? 'Another company has' : `${usedTodayBy.length} other companies have`} this name today:</p>
                  <Columns />
                  <ul className="rows">{usedTodayBy.map((c) => <CompanyRow key={c.companyNumber} company={c} q={q} filters={filters} />)}</ul>
                </>
              )}
            </section>
          ))}

          {sameName.length > 0 && (
            <section>
              <h2>{count(sameName.length, 'other company has', 'other companies have')} exactly this name</h2>
              <Columns />
              <ul className="rows">{sameName.map((c) => <CompanyRow key={c.companyNumber} company={c} q={q} filters={filters} />)}</ul>
            </section>
          )}
        </Dims>
      </main>
    </>
  )
}
