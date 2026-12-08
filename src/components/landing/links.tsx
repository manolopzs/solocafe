import Link from 'next/link'

export function OpenCafeButton({ className = '' }: { className?: string }) {
  return (
    <Link
      href="/auth/signup"
      className={`inline-flex h-14 w-full items-center justify-center rounded-full bg-[#bcd5e3] px-8 text-base font-semibold tracking-[-0.005em] text-[#241d1a] transition-colors hover:bg-[#d3e4ee] lg:w-auto ${className}`}
    >
      Open your café
    </Link>
  )
}

export function StudentSignInLink({ className = '' }: { className?: string }) {
  return (
    <Link
      href="/account/login"
      className={`inline-flex min-h-11 items-center text-base font-medium text-[#fdf7f2] underline-offset-4 hover:underline ${className}`}
    >
      Student? Sign in to order →
    </Link>
  )
}
