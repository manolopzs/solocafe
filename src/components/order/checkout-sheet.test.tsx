/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps, ReactNode } from 'react'
import { CheckoutSheet } from './checkout-sheet'
import type { Customer, Shop } from '@/types'

const routerPush = jest.fn()

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: routerPush }),
}))

jest.mock('next/link', () => ({
  __esModule: true,
  default({ children, href }: { children: ReactNode; href: string }) {
    return <a href={href}>{children}</a>
  },
}))

jest.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => <div>{children}{footer}</div>,
}))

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

beforeEach(() => routerPush.mockClear())

test('uses counter checkout copy without name, phone, or email fields', () => {
  renderCheckout()

  expect(screen.getByRole('button', { name: 'Place order · 2,00 €' })).toBeInTheDocument()
  expect(screen.getByText("You'll pay at the counter.")).toBeInTheDocument()
  expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Phone')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Receipt email')).not.toBeInTheDocument()
  expect(screen.queryByText('Sign up')).not.toBeInTheDocument()
})

test('signed-out place order redirects to signup without submitting', () => {
  const { onSubmit } = renderCheckout()

  fireEvent.click(screen.getByRole('button', { name: 'Place order · 2,00 €' }))

  expect(routerPush).toHaveBeenCalledWith('/account/signup?next=%2Fmain%3Fcart%3D1%26place%3D1')
  expect(onSubmit).not.toHaveBeenCalled()
})

test('signed-in checkout identifies the account and submits without identity fields', () => {
  const customer = { name: 'Ana', email: 'ana@example.com', phone: null } as Customer
  const { onSubmit } = renderCheckout({ customer })

  expect(screen.getByText('Ordering as')).toHaveTextContent('Ordering as Ana')
  fireEvent.click(screen.getByRole('button', { name: 'Place order · 2,00 €' }))

  expect(onSubmit).toHaveBeenCalledWith({ pickupType: 'asap', redeemLoyalty: undefined })
  expect(routerPush).not.toHaveBeenCalled()
})

test('checking the preview shows the loading button without a danger notice', () => {
  renderCheckout({ customer: {} as Customer, blockedReason: 'checking' })

  const button = screen.getByRole('button', { name: 'Place order · 2,00 €' })
  expect(button.querySelector('svg')).toHaveClass('animate-spin')
  expect(button).toBeDisabled()
  expect(screen.queryByText('Checking your order.')).not.toBeInTheDocument()
})

test('shows the owner prep time before place order', () => {
  renderCheckout({ prepMinutes: 15 })

  expect(screen.getByText('Ready in about 15 min')).toBeInTheDocument()
})

test('place order is disabled while the shop is paused', () => {
  renderCheckout({
    customer: {} as Customer,
    blockedReason: 'not_accepting',
    shop: {
      ...shop,
      ordering: { asap_available: false, accepting_pickup: false, status: 'not_accepting' },
    } as Shop,
  })

  expect(screen.getByRole('button', { name: 'Place order · 2,00 €' })).toBeDisabled()
  expect(screen.getByText('Not taking orders right now')).toBeInTheDocument()
})

test('a real blocked reason still shows its danger notice', () => {
  renderCheckout({ blockedReason: 'shop_closed' })

  expect(screen.getByText('The coffee shop is closed right now.')).toBeInTheDocument()
})
