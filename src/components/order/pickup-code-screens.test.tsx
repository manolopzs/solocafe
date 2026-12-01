/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { OrderStatusClient } from '@/components/order/order-status-client'
import type { Order } from '@/types'

jest.mock('next/link', () => ({
  __esModule: true,
  default({ children, href }: { children: ReactNode; href: string }) {
    return <a href={href}>{children}</a>
  },
}))

jest.mock('@/server/queries/orders', () => ({
  getOrderWithItems: jest.fn(async () => null),
}))

const ORDER_ID = '3f6b2c1e-9a0d-4e5f-8b7c-4f2a9c1b7e3d'

const order = {
  id: ORDER_ID,
  shop_id: 'shop-1',
  status: 'received',
  customer_name: 'Lucía',
  customer_phone: null,
  pickup_type: 'asap',
  subtotal_cents: 200,
  total_cents: 200,
  created_at: new Date().toISOString(),
  allowed_transitions: ['preparing', 'cancelled'],
  items: [],
} as unknown as Order & { items: [] }

describe('pickup code on the customer order screen', () => {
  it('shows the 4-character pickup code', () => {
    render(<OrderStatusClient initialOrder={order} />)
    expect(screen.getByText('PICKUP CODE')).toBeInTheDocument()
    expect(screen.getByTestId('pickup-code')).toHaveTextContent(/^7E3D$/)
    expect(screen.getByRole('heading', { name: 'Order received' })).toBeInTheDocument()
    expect(screen.queryByText("We'll update this page when it's ready.")).not.toBeInTheDocument()
    expect(screen.queryByText('Picked up')).not.toBeInTheDocument()
    expect(screen.queryByText('Pickup at')).not.toBeInTheDocument()
  })

  it('no longer shows the old 6-character code', () => {
    render(<OrderStatusClient initialOrder={order} />)
    expect(screen.queryByText('1B7E3D')).not.toBeInTheDocument()
  })
})

describe('"Notify me" on the tracker', () => {
  const original = (globalThis as { Notification?: unknown }).Notification
  beforeEach(() => {
    ;(globalThis as { Notification?: unknown }).Notification = { permission: 'default' }
  })
  afterEach(() => {
    ;(globalThis as { Notification?: unknown }).Notification = original
  })

  it('hides the notification button without a VAPID key', () => {
    render(<OrderStatusClient initialOrder={{ ...order, status: 'preparing' }} />)
    expect(screen.queryByText("Notify me when it's ready")).not.toBeInTheDocument()
  })

  it('hides the notification button for counter orders', () => {
    render(<OrderStatusClient
      initialOrder={{ ...order, status: 'preparing', payment_status: 'pay_at_counter' }}
      vapidPublicKey="public-key"
    />)
    expect(screen.queryByText("Notify me when it's ready")).not.toBeInTheDocument()
  })

  it('keeps the bell inline for paid orders when push is configured', () => {
    render(<OrderStatusClient
      initialOrder={{ ...order, status: 'preparing', payment_status: 'succeeded' }}
      vapidPublicKey="public-key"
    />)
    const label = screen.getByText("Notify me when it's ready")
    expect(label).toHaveClass('inline-flex', 'items-center', 'gap-2')
    expect(label.firstElementChild?.tagName.toLowerCase()).toBe('svg')
  })
})

describe('pickup instructions on the order screen', () => {
  const shop = { id: 'shop-1', name: 'Do Eat', slug: 'do-eat', locale: 'es' } as Order['shop']

  it('shows the localized total for pay-at-counter orders', () => {
    render(<OrderStatusClient
      initialOrder={{
        ...order,
        payment_status: 'pay_at_counter',
        total_cents: 265,
        currency: 'EUR',
        shop,
      }}
    />)
    const pay = screen.getByText('Say your code and pay 2,65 € at the counter.')
    expect(pay).toBeInTheDocument()
    expect(pay).toHaveClass('w-full', 'max-w-none', 'text-wrap')
  })

  it('keeps the original instructions for paid orders', () => {
    render(<OrderStatusClient initialOrder={{ ...order, payment_status: 'succeeded' }} />)
    expect(screen.getByText('Come to the counter and say your code.')).toBeInTheDocument()
  })

  it('does not repeat the estimated ready time', () => {
    render(<OrderStatusClient initialOrder={{ ...order, estimated_ready_minutes: 15 }} />)
    expect(screen.queryByText(/Ready in about/)).not.toBeInTheDocument()
  })

  it('shows a three-segment bar and moves the pickup window under the current step', () => {
    render(<OrderStatusClient
      initialOrder={{
        ...order,
        shop,
        pickup_window_starts_at: '2026-12-01T12:01:00.000Z',
        pickup_window_ends_at: '2026-12-01T12:06:00.000Z',
      }}
    />)
    expect(screen.getByText('Ordered')).toBeInTheDocument()
    expect(screen.getByText('Ready between 13:01 and 13:06')).toBeInTheDocument()
    expect(screen.queryByText(/Pickup between/)).not.toBeInTheDocument()
    const segments = screen.getByTestId('status-bar').querySelectorAll('[data-state]')
    expect(segments).toHaveLength(3)
    expect(segments[0]).toHaveAttribute('data-state', 'current')
    expect(segments[0].firstElementChild).toHaveClass('bg-sky', 'status-fill')
    expect(segments[1]).toHaveAttribute('data-state', 'next')
    expect(segments[2]).toHaveAttribute('data-state', 'next')
    expect(screen.getByTestId('pickup-code-card')).toHaveClass('bg-sky-tint', 'rounded-code')
    expect(screen.getByTestId('order-status-card')).toHaveClass('rounded-card', 'border-border', 'bg-surface-elevated')
  })

  it('advances the bar when the order is preparing', () => {
    render(<OrderStatusClient initialOrder={{ ...order, status: 'preparing' }} />)
    expect(screen.getByRole('heading', { name: 'Order received' })).toBeInTheDocument()
    expect(screen.getByText('Preparing')).toBeInTheDocument()
    const segments = screen.getByTestId('status-bar').querySelectorAll('[data-state]')
    expect(segments[0]).toHaveAttribute('data-state', 'done')
    expect(segments[0].firstElementChild).toHaveClass('bg-foreground')
    expect(segments[1]).toHaveAttribute('data-state', 'current')
    expect(segments[1].firstElementChild).toHaveClass('bg-sky')
    expect(segments[2]).toHaveAttribute('data-state', 'next')
  })
})
