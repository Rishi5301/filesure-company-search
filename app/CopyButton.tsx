'use client'
import { useState } from 'react'

/** The message has its space reserved, so nothing moves. It is emptied first so that a second copy is announced again. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [message, setMessage] = useState('')
  async function copy() {
    setMessage('')
    let result = `${label} copied`
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      result = 'Could not copy. Select the number and copy it.'
    }
    setTimeout(() => setMessage(result), 100)
  }
  return <><button type="button" aria-label={`Copy ${label.toLowerCase()}`} onClick={copy}>Copy</button><span className="copied" role="status">{message}</span></>
}
