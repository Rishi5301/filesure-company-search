'use client'
import { type FormEvent, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from './Icon.tsx'
import { searchLink } from './links.ts'
import { useNavigation } from './Navigation.tsx'

const isTouch = () => matchMedia('(pointer: coarse)').matches

export function SearchBox({ q = '' }: { q?: string }) {
  const { waiting, sent, go } = useNavigation()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(q)
  const [error, setError] = useState('')

  // A new address shows its own search. But when it is the search sent from here, keep what was typed while waiting for it.
  useLayoutEffect(() => {
    if (sent.current?.q !== q) sent.current = null
    setText(sent.current?.text ?? q)
    setError('')
    // From the start page this is a new box: carry on typing in it. Not on phones, where it would open the keyboard.
    if (sent.current && document.activeElement === document.body && !isTouch()) input.current?.focus()
  }, [q])

  function type(value: string) {
    setText(value)
    setError('')
    if (sent.current) sent.current.text = value
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!text.trim()) {
      setError('Type a company name or number')
      input.current?.focus()
      return
    }
    if (isTouch()) input.current?.blur() // closes the phone keyboard, which covers the results
    go(searchLink(text.trim()), text.trim())
  }

  return (
    <form className="search" role="search" action="/" onSubmit={submit}>
      <label htmlFor="q">Company name or number</label>
      <div className="search-card">
        <Icon name="search" />
        <input ref={input} id="q" name="q" value={text} onChange={(e) => type(e.target.value)}
          placeholder="Company name or number" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search"
          aria-invalid={!!error} aria-describedby={error ? 'q-error' : undefined} />
        {text && (
          <button type="button" className="clear" aria-label="Clear search" onClick={() => { type(''); input.current?.focus() }}>
            <Icon name="close" />
          </button>
        )}
        <button type="submit" className="primary">{waiting === 'Searching…' ? waiting : 'Search'}</button>
      </div>
      {error && <p id="q-error" className="error" role="alert">{error}</p>}
    </form>
  )
}
