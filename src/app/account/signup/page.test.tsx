/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import AccountSignupPage from './page'

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('next=%2Fmain%3Fcart%3D1%26place%3D1'),
}))

jest.mock('next/link', () => ({
  __esModule: true,
  default({ children, href, className }: { children: ReactNode; href: string; className?: string }) {
    return <a href={href} className={className}>{children}</a>
  },
}))

jest.mock('@/server/actions/account-auth', () => ({ accountSignupAction: jest.fn() }))

test('customer signup carries next through the form and login link without a phone field', () => {
  render(<AccountSignupPage />)

  expect(screen.getByDisplayValue('/main?cart=1&place=1')).toHaveAttribute('name', 'next')
  expect(screen.getByLabelText('Name')).toBeInTheDocument()
  expect(screen.getByLabelText('Email')).toBeInTheDocument()
  expect(screen.getByLabelText('Password')).toBeInTheDocument()
  expect(screen.queryByLabelText('Phone')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute(
    'href',
    '/account/login?next=%2Fmain%3Fcart%3D1%26place%3D1',
  )
})
