import Link from 'next/link'
import { SearchBox } from './SearchBox.tsx'

/** The start page has its search box in the middle, so its header comes without one. */
export function Header({ q }: { q?: string }) {
  return (
    <header>
      <div className="wide">
        <Link className="brand" href="/">Company search</Link>
        {q !== undefined && <SearchBox q={q} />}
        <span className="dataset">Demo dataset · 600 companies</span>
      </div>
    </header>
  )
}
