import { Header } from './Header.tsx'
import Link from 'next/link'

export default function NotFound() {
  return (
    <>
      <Header q="" />
      <main className="wide">
        <section className="message">
          <h1>Company not found</h1>
          <p>There is no company or page at this address.</p>
          <Link className="button" href="/">Search companies</Link>
        </section>
      </main>
    </>
  )
}
