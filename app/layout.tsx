import type { ReactNode } from 'react'

export const metadata = { title: 'Company search', description: 'Find the right company among 600 fictional Indian companies.' }

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
