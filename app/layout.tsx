import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import type { ReactNode } from 'react'
import { Navigation } from './Navigation.tsx'
import './styles.css'

const geist = Geist({ subsets: ['latin', 'latin-ext'], variable: '--font-sans' }) // latin-ext has the ₹ sign
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' })

export const metadata: Metadata = {
  title: { default: 'Company search', template: '%s | Company search' },
  description: 'Find the right company among 600 fictional Indian companies, even with a misspelt, previous or shared name.',
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <body>
        <Navigation>{children}</Navigation>
        <footer>
          <div className="wide">
            <p>All companies on this site are fictional. Any likeness to a real company is accidental.</p>
            <p>An independent demo, not a FileSure product.</p>
          </div>
        </footer>
      </body>
    </html>
  )
}
