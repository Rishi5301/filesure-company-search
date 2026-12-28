'use client'
import { useState } from 'react'
import { AppLink } from './Navigation.tsx'

const FIRST = 5

/** Words that complete the name, for a search of one word. */
export function MoreWords({ words }: { words: { word: string; count: number; href: string }[] }) {
  const [all, setAll] = useState(false)
  const rest = words.length - FIRST
  return (
    <div className="words">
      <h2>Add a word</h2>
      <ul>
        {(all ? words : words.slice(0, FIRST)).map((w) => (
          <li key={w.word}><AppLink className="chip" href={w.href}>{w.word} <small>{w.count}</small></AppLink></li>
        ))}
        {rest > 0 && <li><button type="button" className="chip" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `${rest} more`}</button></li>}
      </ul>
    </div>
  )
}
