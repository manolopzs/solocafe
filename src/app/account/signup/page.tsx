'use client'

import { Suspense, useActionState, useState } from 'react'
import { phonePlaceholder } from '@/lib/phone'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { accountSignupAction } from '@/server/actions/account-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PhosphorIcon } from '@/components/icons/phosphor'
import { CUSTOMER_HOME_PATH } from '@/lib/site'
import { SignupError } from '@/components/auth/signup-error'
import { SoloCafeWordmark } from '@/components/brand/solo-cafe-logo'

export default function AccountSignupPage() {
  return <Suspense fallback={null}><AccountSignupForm /></Suspense>
}

function AccountSignupForm() {
  const [state, formAction, pending] = useActionState(accountSignupAction, null)
  const [showPassword, setShowPassword] = useState(false)
  const next = useSearchParams().get('next')
  const loginHref = next ? `/account/login?next=${encodeURIComponent(next)}` : '/account/login'

  return (
    <main className="flex min-h-screen flex-col bg-background px-5 py-8">
      <div className="phone-col flex flex-1 flex-col">
        <Link href={CUSTOMER_HOME_PATH} className="inline-flex min-h-11 items-center self-start" aria-label="Solo Café, home">
          <SoloCafeWordmark height={24} />
        </Link>

        <h1 className="mt-10 text-[2rem] font-medium leading-tight tracking-tight text-heading">Create your account</h1>
        <p className="mt-2 text-base leading-6 text-muted-foreground">Save your history and reorder your favorites in seconds.</p>

        <form action={formAction} className="mt-8 space-y-4">
          {next && <input type="hidden" name="next" value={next} />}
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" type="text" required autoComplete="name" placeholder="Alex Smith" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@email.com" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" name="phone" type="tel" autoComplete="tel" placeholder={phonePlaceholder()} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <div className="relative mt-1.5">
              <Input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Minimum 8 characters"
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <PhosphorIcon name={showPassword ? 'eye-slash' : 'eye'} className="h-4 w-4" />
              </button>
            </div>
          </div>

          {state?.error && <SignupError state={state} loginHref={loginHref} recoverHref="/auth/forgot-password" />}

          <Button type="submit" disabled={pending} size="lg" className="w-full">
            {pending ? 'Creating account...' : 'Sign up free'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link href={loginHref} className="font-medium text-accent underline underline-offset-2">
            Log in
          </Link>
        </p>
      </div>
    </main>
  )
}
