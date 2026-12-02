import Link from 'next/link'
import { SoloCafeWordmark } from '@/components/brand/solo-cafe-logo'

const links = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#for-cafes', label: 'For cafés' },
]

export function FloatingNav() {
  return (
    <div className="fixed inset-x-0 top-3 z-50 px-3">
      <nav
        aria-label="Main"
        className="glass relative mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 rounded-[var(--glass-radius-bar)] px-3 text-[color:var(--glass-text)] lg:h-16 lg:px-5"
      >
        <Link href="/" className="inline-flex min-h-11 shrink-0 items-center" aria-label="Solo Café, home">
          <SoloCafeWordmark height={24} onDark />
        </Link>

        <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 lg:flex">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center text-sm font-medium">
              {link.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/account/login"
            className="hidden min-h-11 items-center px-3 text-sm font-medium lg:inline-flex"
          >
            Sign in
          </Link>
          <Link href="/auth/signup" className="inline-flex min-h-11 items-center">
            <span className="inline-flex h-10 items-center rounded-full bg-[#bcd5e3] px-4 text-sm font-semibold tracking-[-0.005em] text-[#241d1a]">
              Open your café
            </span>
          </Link>
        </div>
      </nav>
    </div>
  )
}
