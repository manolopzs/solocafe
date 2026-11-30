'use server'

import { redirect } from 'next/navigation'
import { apiPost, apiPatch } from '@/lib/api/server'
import { setToken, removeToken } from '@/lib/auth'
import { loginErrorMessage, signupErrorState } from '@/lib/api/errors'

export async function accountLoginAction(prevState: unknown, formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  if (!email || !password) {
    return { error: 'Enter your email and password' }
  }

  let token: string | undefined
  try {
    const data = await apiPost<{ token: string; user: { id: string; email: string; customer: { id: string; name: string | null; phone: string | null } | null } }>(
      '/auth/login',
      { email, password },
      false
    )
    token = data.token
  } catch (err) {
    return { error: loginErrorMessage(err) }
  }

  if (token) {
    await setToken(token)
  }
  redirect(safeAccountNext(formData))
}

export async function accountSignupAction(prevState: unknown, formData: FormData) {
  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const name = formData.get('name') as string
  const phone = formData.get('phone') as string

  if (!email || !password) {
    return { error: 'Enter your email and password' }
  }

  let token: string | undefined
  try {
    const data = await apiPost<{ token: string; user: { id: string; email: string; customer: { id: string; name: string | null; phone: string | null } | null } }>(
      '/auth/signup',
      { user: { email, password } },
      false
    )
    token = data.token
  } catch (err) {
    return signupErrorState(err)
  }

  if (token) {
    await setToken(token)
  }

  if (name || phone) {
    try {
      await apiPatch('/customers/me', { customer: { name, phone } })
    } catch {
      // ignore update error, user can fill profile later
    }
  }

  redirect(safeAccountNext(formData))
}

function safeAccountNext(formData: FormData) {
  const next = formData.get('next')
  if (typeof next !== 'string') return '/account'
  return next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/account'
}

export async function accountLogoutAction() {
  await removeToken()
  redirect('/')
}
