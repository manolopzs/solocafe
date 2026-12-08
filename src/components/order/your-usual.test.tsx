/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import { YourUsual } from './your-usual'
import { formatMoney } from '@/lib/ordering'
import type { MenuItem, ModifierOption, Order, YourUsualItem } from '@/types'

const item = (id: string, extra: Partial<MenuItem> = {}) =>
  ({ id, name: id === 'latte' ? 'Latte' : 'Cookie', is_active: true, is_86ed: false, price_cents: 450, ...extra }) as MenuItem
const option = (id: string, name: string) => ({ id, name }) as ModifierOption

const latest = {
  id: 'latest',
  shop_id: 'shop-1',
  total_cents: 450,
  currency: 'EUR',
  items: [
    {
      item_id: 'latte',
      quantity: 1,
      item_name_snapshot: 'Latte',
      modifiers: [
        { option_id: 'large', option_name_snapshot: 'Large' },
        { option_id: 'oat', option_name_snapshot: 'Oat' },
      ],
    },
    { item_id: 'sold-out', quantity: 1, item_name_snapshot: 'Mocha', modifiers: [] },
  ],
} as unknown as Order

const recent = {
  id: 'recent-cookie',
  shop_id: 'shop-1',
  total_cents: 200,
  currency: 'EUR',
  items: [
    { item_id: 'cookie', quantity: 1, item_name_snapshot: 'Cookie', modifiers: [] },
    { item_id: 'sold-out', quantity: 1, item_name_snapshot: 'Mocha', modifiers: [] },
  ],
} as unknown as Order

const usuals: YourUsualItem[] = [
  {
    menu_item_id: 'latte',
    name: 'Latte',
    times_ordered: 4,
    modifier_option_ids: ['large', 'oat'],
    modifier_names: ['Large', 'Oat'],
  },
  { menu_item_id: 'sold-out', name: 'Mocha', times_ordered: 2, modifier_option_ids: [], modifier_names: [] },
]

const menuItems = [item('latte'), item('cookie'), item('sold-out', { name: 'Mocha', is_86ed: true })]
const modifierOptions = [option('large', 'Large'), option('oat', 'Oat')]

function renderUsual(onReorder = jest.fn(), onAddUsual = jest.fn()) {
  render(
    <YourUsual
      shopId="shop-1"
      currency="EUR"
      locale="en-IE"
      latestOrder={latest}
      recentOrders={[recent]}
      usuals={usuals}
      items={menuItems}
      modifierOptions={modifierOptions}
      onReorder={onReorder}
      onAddUsual={onAddUsual}
    />,
  )
  return { onReorder, onAddUsual }
}

describe('YourUsual', () => {
  it('shows the last order, recent orders, and usuals', () => {
    renderUsual()
    expect(screen.getByText('Your usual')).toBeInTheDocument()
    expect(screen.getAllByText('Latte').length).toBeGreaterThan(0)
    expect(screen.getByText('Large, Oat')).toBeInTheDocument()
    expect(screen.getByText(formatMoney(450, 'EUR', 'en-IE'))).toBeInTheDocument()
    expect(screen.getByText('1 item is no longer available')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Order again' })).toBeEnabled()
    expect(screen.getByRole('heading', { name: 'Recent' })).toBeInTheDocument()
    expect(screen.getByText('Large · Oat')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cookie' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mocha/ })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your usuals' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Latte' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add Mocha' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /favorite/i })).not.toBeInTheDocument()
  })

  it('puts the kept items in the bag from Order again and from Recent', () => {
    const { onReorder } = renderUsual()
    fireEvent.click(screen.getByRole('button', { name: 'Order again' }))
    expect(onReorder).toHaveBeenCalledWith(
      [expect.objectContaining({ itemId: 'latte', quantity: 1, modifierIds: ['large', 'oat'] })],
      '1 item is no longer available',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Cookie' }))
    expect(onReorder).toHaveBeenLastCalledWith(
      [expect.objectContaining({ itemId: 'cookie', modifierIds: [] })],
      '1 item is no longer available',
    )
  })

  it('adds one usual item with its usual options', () => {
    const { onAddUsual } = renderUsual()
    fireEvent.click(screen.getByRole('button', { name: 'Add Latte' }))
    expect(onAddUsual).toHaveBeenCalledWith({ itemId: 'latte', quantity: 1, modifierIds: ['large', 'oat'] })
  })

  it('hides the usual card and its recent chip when every item is gone', () => {
    const gone = {
      ...latest,
      items: [{ item_id: 'sold-out', quantity: 1, item_name_snapshot: 'Mocha', modifiers: [] }],
    } as unknown as Order
    render(
      <YourUsual
        shopId="shop-1"
        currency="EUR"
        locale="en-IE"
        latestOrder={gone}
        recentOrders={[gone, recent]}
        usuals={[]}
        items={menuItems}
        modifierOptions={modifierOptions}
        onReorder={jest.fn()}
        onAddUsual={jest.fn()}
      />,
    )

    expect(screen.queryByText('Your usual')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Order again' })).not.toBeInTheDocument()
    expect(screen.queryByText(formatMoney(450, 'EUR', 'en-IE'))).not.toBeInTheDocument()
    expect(screen.queryByText('Previous order')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cookie' })).toBeInTheDocument()
  })

  it('renders nothing when the only past order is sold out', () => {
    const gone = {
      ...latest,
      items: [{ item_id: 'sold-out', quantity: 1, item_name_snapshot: 'Mocha', modifiers: [] }],
    } as unknown as Order
    const { container } = render(
      <YourUsual
        shopId="shop-1"
        currency="EUR"
        locale="en-IE"
        latestOrder={gone}
        recentOrders={[gone]}
        usuals={[]}
        items={menuItems}
        modifierOptions={modifierOptions}
        onReorder={jest.fn()}
        onAddUsual={jest.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when this shop has no past orders', () => {
    const { container } = render(
      <YourUsual
        shopId="shop-1"
        currency="EUR"
        locale="en-IE"
        latestOrder={null}
        recentOrders={[]}
        usuals={[]}
        items={menuItems}
        modifierOptions={modifierOptions}
        onReorder={jest.fn()}
        onAddUsual={jest.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
