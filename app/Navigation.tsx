'use client'
// Runs every move to another search or company as one React transition, so the whole page knows that something is on its way:
// what is on screen stays (dimmed), the Search button says so, and screen readers hear it.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createContext, type ReactNode, type RefObject, useContext, useEffect, useRef, useState, useTransition } from 'react'

type Waiting = '' | 'Searching…' | 'Opening…'

/** The search just sent from the search box, and what the box says now: people keep typing while they wait. */
interface Sent { q: string; text: string }

const Context = createContext({
  waiting: '' as Waiting, sent: { current: null } as RefObject<Sent | null>,
  run: (_action: () => void, _word: Waiting) => {}, go: (_href: string, _typed?: string) => {}, arrived: (_heading: HTMLElement) => {}, say: (_text: string) => {},
})
export const useNavigation = () => useContext(Context)

export function Navigation({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [word, setWord] = useState<Waiting>('')
  const [message, say] = useState('')
  const moved = useRef(false) // false on the first page, where the browser decides the focus
  const sent = useRef<Sent>(null) // kept here because the start page and the results have separate search boxes
  const waiting = pending ? word : ''

  const run = (action: () => void, word: Waiting) => {
    moved.current = true
    setWord(word)
    startTransition(action)
  }
  const go = (href: string, typed?: string) => {
    sent.current = typed ? { q: typed, text: typed } : null
    run(() => router.push(href), href.startsWith('/company/') ? 'Opening…' : 'Searching…')
  }
  // If the control just used is gone, the focus moves to the new heading instead of being lost.
  const arrived = (heading: HTMLElement) => {
    if (moved.current && document.activeElement === document.body) heading.focus({ preventScroll: true })
  }
  return (
    <Context value={{ waiting, sent, run, go, arrived, say }}>
      <p className="hidden" role="status">{waiting || message}</p>
      {children}
    </Context>
  )
}

/** A link inside the app. Opening it in a new tab still works. */
export function AppLink({ href, className, label, children }: { href: string; className?: string; label?: string; children: ReactNode }) {
  const { go } = useNavigation()
  return <Link href={href} className={className} aria-label={label} prefetch={false} onNavigate={(e) => { e.preventDefault(); go(href) }}>{children}</Link>
}

/** After a failed search: asks the server for the same page again. */
export function TryAgain() {
  const router = useRouter()
  const { run } = useNavigation()
  return <button type="button" onClick={() => run(router.refresh, 'Searching…')}>Try again</button>
}

/** Dims its content while the next search or company loads. */
export function Dims({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className} aria-busy={!!useNavigation().waiting}>{children}</div>
}

/** The main heading of every page. `announce` is what screen readers hear when new results replace old ones. */
export function PageHeading({ announce = '', children }: { announce?: string; children: ReactNode }) {
  const { arrived, say } = useNavigation()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (heading.current) arrived(heading.current)
    say(announce)
    return () => say('')
  }, [announce])
  return <h1 ref={heading} tabIndex={-1}>{children}</h1>
}
