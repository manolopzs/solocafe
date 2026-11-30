/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps, ReactNode } from 'react'
import { CheckoutSheet } from './checkout-sheet'
import type { Customer, Shop } from '@/types'

jest.mock('next/link', () => ({
  __esModule: true,
  default({ children, href }: { children: ReactNode; href: string }) {
    return <a href={href}>{children}</a>
  },
}))

jest.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => <div>{children}{footer}</div>,
}))

jest.mock('@/server/actions/customers', () => ({ updateCustomerProfile: jest.fn() }))

const shop = { id: 'shop-1', slug: 'main', locale: 'en-GB', ordering: { asap_available: true } } as Shop
const lines = [{ key: 'line-1', name: 'Cortado', detail: '', quantity: 1, lineTotal: '2,00 €', unavailable: false }]

function renderCheckout(overrides: Partial<ComponentProps<typeof CheckoutSheet>> = {}) {
  const props: ComponentProps<typeof CheckoutSheet> = {
    open: true,
    onClose: jest.fn(),
    shop,
    customer: null,
    lines,
    total: '2,00 €',
    blockedReason: null,
    loading: false,
    error: null,
    onQuantity: jest.fn(),
    onRemove: jest.fn(),
    onSubmit: jest.fn(),
    ...overrides,
  }
  render(<CheckoutSheet {...props} />)
  return props
}

test.each([
  ['en-GB', '+44'],
  ['pt', '+351'],
])('shows the %s dial prefix as an adornment without helper copy', (locale, prefix) => {
  renderCheckout({ shop: { ...shop, locale } })

  const input = screen.getByLabelText('Phone')
  expect(screen.getByText(prefix)).toHaveAttribute('aria-hidden', 'true')
  expect(input).toHaveAttribute('placeholder', '612 345 678')
  expect(input).not.toHaveAttribute('aria-describedby')
  expect(input).toHaveClass('pl-16')
  expect(screen.queryByText(/So we can tell you/)).not.toBeInTheDocument()
})

test('uses the counter checkout copy without email or signup prompts', () => {
  renderCheckout()

  expect(screen.getByRole('button', { name: 'Place order · 2,00 €' })).toBeInTheDocument()
  expect(screen.getByText("You'll pay at the counter.")).toBeInTheDocument()
  expect(screen.queryByLabelText('Receipt email')).not.toBeInTheDocument()
  expect(screen.queryByText('Sign up')).not.toBeInTheDocument()
  expect(screen.queryByText(/Want to order faster/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Pay/ })).not.toBeInTheDocument()
})

test('shows an inline error and does not submit when the guest name is empty', () => {
  const { onSubmit } = renderCheckout()

  fireEvent.click(screen.getByRole('button', { name: 'Place order · 2,00 €' }))

  const name = screen.getByLabelText('Name')
  expect(name).toHaveAttribute('aria-invalid', 'true')
  expect(name).toHaveAttribute('aria-describedby', 'customerName-error')
  expect(screen.getByRole('alert')).toHaveTextContent('Enter your name')
  expect(onSubmit).not.toHaveBeenCalled()
})

test('allows a guest to submit with only a name', () => {
  const { onSubmit } = renderCheckout()

  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } })
  fireEvent.click(screen.getByRole('button', { name: 'Place order · 2,00 €' }))

  expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
    customerName: 'Ana',
    customerPhone: '',
  }))
})

test('uses the same counter CTA for signed-in checkout', () => {
  const customer = { name: 'Ana', email: 'ana@example.com', phone: '600111222' } as Customer
  renderCheckout({ customer })

  expect(screen.getByRole('button', { name: 'Place order · 2,00 €' })).toBeInTheDocument()
  expect(screen.getByText("You'll pay at the counter.")).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Pay/ })).not.toBeInTheDocument()
})
