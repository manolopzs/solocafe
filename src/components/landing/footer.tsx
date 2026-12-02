import Link from 'next/link'
import { SoloCafeWordmark } from '@/components/brand/solo-cafe-logo'

const links = [
  { href: '/account/login', label: 'Sign in' },
  { href: '/auth/signup', label: 'Create account' },
  { href: '/demo', label: 'Demo' },
  { href: '/aviso-legal', label: 'Aviso legal' },
  { href: '/privacidad', label: 'Privacidad' },
  { href: '/terminos', label: 'Términos' },
  { href: '/cookies', label: 'Cookies' },
  { href: '/contacto', label: 'Contacto' },
]

export function Footer() {
  return (
    <footer className="border-t border-[#fdf7f2]/10 px-5 py-8 lg:px-12 lg:py-10">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2 lg:flex-row lg:items-center lg:gap-6">
        <Link href="/" className="inline-flex min-h-11 w-fit shrink-0 items-center" aria-label="Solo Café, home">
          <SoloCafeWordmark height={24} onDark />
        </Link>
        <nav aria-label="Footer" className="grid grid-cols-2 lg:flex lg:flex-1 lg:items-center lg:justify-end">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex min-h-11 items-center text-sm text-[#c0bab6] hover:text-[#fdf7f2] lg:px-2.5"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}
