import type { Company, Filters, Result } from '../src/search/types.ts'
import { date } from './format.ts'
import { Icon } from './Icon.tsx'
import { companyLink } from './links.ts'
import { AppLink } from './Navigation.tsx'

const STATUS_ICONS = { Active: 'check', 'Strike Off': 'close', Amalgamated: 'merge', 'Under Liquidation': 'hourglass' } as const

export function Status({ status }: { status: string }) {
  const icon = STATUS_ICONS[status as keyof typeof STATUS_ICONS]
  return <span className="status" data-status={status}>{icon && <Icon name={icon} />}{status}</span>
}

const PARTS = [6, 8, 12, 15] // where the state, year, type and serial parts of a company number start

/** A company number with small gaps between its parts, so two are easy to compare. The gaps are only CSS: copying and finding use the plain number.
 *  role="img" with a label makes screen readers say one value instead of its pieces. */
export function CompanyNumber({ number, marked = [] }: { number: string; marked?: number[] }) {
  const pieces: { text: string; gap: boolean; mark: boolean }[] = []
  ;[...number].forEach((character, i) => {
    const gap = PARTS.includes(i)
    const mark = marked.includes(i)
    const last = pieces.at(-1)
    if (last && !gap && last.mark === mark) last.text += character
    else pieces.push({ text: character, gap, mark })
  })
  return (
    <span className="number" role="img" aria-label={number}>
      <span aria-hidden="true">
        {pieces.map(({ text, gap, mark }, i) => mark ? <mark key={i} className={gap ? 'gap' : undefined}>{text}</mark> : <span key={i} className={gap ? 'gap' : undefined}>{text}</span>)}
      </span>
    </span>
  )
}

interface Props {
  company: Company & Partial<Result>
  q?: string
  filters?: Filters
  /** Why this one is here, when its section heading does not already say it. */
  label?: string
  /** Positions in the company number to highlight. */
  marked?: number[]
}

export function CompanyRow({ company, q, filters, label, marked }: Props) {
  const { matchedOldName } = company
  return (
    <li>
      <AppLink className="row" href={companyLink(company.companyNumber, q, filters)}>
        <span className="name">
          {label && <span className="reason-label">{label}</span>}
          <span className="title">{company.name}</span>
          {matchedOldName ? (
            <span className="old-name-match">
              <span>Your search matches its previous name</span>
              <strong>{matchedOldName}</strong>
              {company.oldNameUsedToday && <span>Another company has this name today</span>}
            </span>
          ) : company.oldNames.map((name) => <span key={name} className="formerly">Formerly {name}</span>)}
        </span>
        <span className="date"><span className="hidden">Incorporated </span><time dateTime={company.incorporated}>{date(company.incorporated)}</time></span>
        <span className="state"><span className="hidden">State </span>{company.state}</span>
        <span className="number-cell"><span className="hidden">Company number </span><CompanyNumber number={company.companyNumber} marked={marked} /></span>
        <span className="status-cell"><span className="hidden">Status </span><Status status={company.status} /></span>
        <span className="view"><span>View</span><Icon name="right" /></span>
      </AppLink>
    </li>
  )
}

export function Columns() {
  return (
    <div className="columns" aria-hidden="true">
      <span>Registered name</span><span>Incorporated</span><span>State</span><span>Company number</span><span>Status</span>
    </div>
  )
}
