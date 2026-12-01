/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { OrderCard, primaryAction } from './order-card'
import { ordersForTab, type OrderWithItems } from './kds-client'
import { pickupCode } from '@/lib/pickup-code'
import { api } from '@/lib/api/client'
import type { Order } from '@/types'

jest.mock('@/lib/api/client', () => ({ api: { patch: jest.fn(), get: jest.fn() } }))
jest.mock('@/server/actions/menu', () => ({ toggleItem86: jest.fn() }))

const mockedPatch = api.patch as jest.MockedFunction<typeof api.patch>

function order(overrides: Partial<OrderWithItems> = {}): OrderWithItems {
  return {
    id: '6f1c2a10-1b2c-4d3e-8f90-a1b2c3d47263',
    shop_id: 'shop-1',
    customer_id: 'cust-1',
    status: 'received',
    payment_status: 'pay_at_counter',
    subtotal_cents: 265,
    tax_cents: 0,
    tip_cents: 0,
    total_cents: 265,
    currency: 'EUR',
    pickup_type: 'asap',
    pickup_time: null,
    customer_name: 'Lucía',
    special_instructions: null,
    allowed_transitions: ['preparing', 'cancelled'],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    shop: { id: 'shop-1', name: 'Do Eat', slug: 'do-eat-ie', locale: 'es', timezone: 'Europe/Madrid' } as Order['shop'],
    items: [
      {
        id: 'item-1',
        order_id: 'o',
        item_id: 'latte',
        item_name_snapshot: 'Latte',
        unit_price_cents: 265,
        quantity: 1,
        subtotal_cents: 265,
        modifiers: [
          { id: 'm1', order_item_id: 'item-1', option_id: 'large', option_name_snapshot: 'Large', price_cents: 80 },
          { id: 'm2', order_item_id: 'item-1', option_id: 'oat', option_name_snapshot: 'Oat', price_cents: 0 },
        ],
      },
    ],
    ...overrides,
  }
}

function renderCard(o: OrderWithItems, onUpdated = jest.fn()) {
  render(<OrderCard order={o} items={o.items} shopId="shop-1" onUpdated={onUpdated} />)
  return onUpdated
}

beforeEach(() => mockedPatch.mockReset())

test('shows the same pickup code the customer sees, the name, size and milk', () => {
  const o = order()
  renderCard(o)
  expect(screen.getByTestId('kds-pickup-code')).toHaveTextContent(pickupCode(o.id))
  expect(screen.getByTestId('kds-pickup-code')).toHaveTextContent('7263')
  expect(screen.getByText('Lucía')).toBeInTheDocument()
  expect(screen.getByText('Large · Oat')).toBeInTheDocument()
})

test('pay at counter orders carry an unpaid badge with the amount', () => {
  renderCard(order())
  expect(screen.getByTestId('kds-payment-badge')).toHaveTextContent(/Pagar en barra · 2,65\s€/)
})

test('paid orders say so instead', () => {
  renderCard(order({ payment_status: 'succeeded' }))
  expect(screen.getByTestId('kds-payment-badge')).toHaveTextContent('Pagado')
})

test('one big action per state', () => {
  expect(primaryAction({ status: 'received', allowed_transitions: ['preparing', 'cancelled'] })).toEqual({
    label: 'Marcar listo',
    steps: ['preparing', 'ready'],
  })
  expect(primaryAction({ status: 'preparing', allowed_transitions: ['ready', 'cancelled'] })?.steps).toEqual(['ready'])
  expect(primaryAction({ status: 'ready', allowed_transitions: ['picked_up'] })).toEqual({
    label: 'Entregado',
    steps: ['picked_up'],
  })
  expect(primaryAction({ status: 'picked_up', allowed_transitions: [] })).toBeNull()
})

test('Marcar listo moves a received order through preparing to ready', async () => {
  const o = order()
  mockedPatch
    .mockResolvedValueOnce({ order: { ...o, status: 'preparing' } })
    .mockResolvedValueOnce({ order: { ...o, status: 'ready' } })
  const onUpdated = renderCard(o)

  fireEvent.click(screen.getByRole('button', { name: 'Marcar listo' }))

  await waitFor(() => expect(onUpdated).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'ready' })))
  expect(mockedPatch.mock.calls.map((call) => call[1])).toEqual([
    { order: { status: 'preparing' } },
    { order: { status: 'ready' } },
  ])
})

test('cancelling needs a second tap', async () => {
  const o = order()
  mockedPatch.mockResolvedValueOnce({ order: { ...o, status: 'cancelled' } })
  renderCard(o)

  fireEvent.click(screen.getByRole('button', { name: 'Cancelar pedido' }))
  expect(mockedPatch).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Sí, cancelar' }))

  await waitFor(() => expect(mockedPatch).toHaveBeenCalledWith('/shops/shop-1/orders/' + o.id, { order: { status: 'cancelled' } }))
})

test('tabs group pending and ready orders, oldest first', () => {
  const older = order({ id: 'a-0001', status: 'preparing', created_at: '2026-11-30T10:00:00Z' })
  const newer = order({ id: 'a-0002', status: 'received', created_at: '2026-11-30T10:05:00Z' })
  const ready = order({ id: 'a-0003', status: 'ready', created_at: '2026-11-30T09:00:00Z' })

  expect(ordersForTab([newer, ready, older], 'pending').map((o) => o.id)).toEqual(['a-0001', 'a-0002'])
  expect(ordersForTab([newer, ready, older], 'ready').map((o) => o.id)).toEqual(['a-0003'])
})
