/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { OrderPageClient } from './order-page-client'
import { useCartPreview } from './hooks/use-cart-preview'
import { useShopCart } from './hooks/use-shop-cart'
import type { CartPreview, Customer, MenuItem, ModifierOption, Shop, YourUsual } from '@/types'

jest.mock('next/link', () => ({
  __esModule: true,
  default({ children, href }: { children: ReactNode; href: string }) {
    return <a href={href}>{children}</a>
  },
}))

jest.mock('@/server/actions/orders', () => ({ createOrder: jest.fn() }))
jest.mock('@/server/queries/favorites', () => ({ addFavorite: jest.fn(), removeFavorite: jest.fn() }))
jest.mock('./hooks/use-cart-preview', () => ({ useCartPreview: jest.fn() }))
jest.mock('./hooks/use-shop-cart', () => ({ useShopCart: jest.fn() }))
jest.mock('./checkout-sheet', () => ({ CheckoutSheet: () => null }))

const mockedUseCartPreview = useCartPreview as jest.MockedFunction<typeof useCartPreview>
const mockedUseShopCart = useShopCart as jest.MockedFunction<typeof useShopCart>

const shop = {
  id: 'shop-1',
  slug: 'main',
  name: 'Solo Cafe',
  currency: 'EUR',
  locale: 'en-GB',
  logo_url: null,
} as Shop
const customer = { id: 'customer-1', name: 'Ana' } as Customer
const cart = {
  lines: [{ itemId: 'latte', quantity: 1, modifierIds: ['oat'] }],
  add: jest.fn(),
  setQuantity: jest.fn(),
  remove: jest.fn(),
  replace: jest.fn(),
  clear: jest.fn(),
}
const readyPreview = {
  total_cents: 450,
  checkout_blocked_reason: null,
  lines: [{ line_total_cents: 450, available: true }],
} as CartPreview

function renderOrder({
  customer: currentCustomer = customer,
  blockedReason = null,
  onCreateOrder = jest.fn(),
  lines = cart.lines,
  yourUsual = null,
  menuItems = [],
  modifierOptions = [],
  autoPlace = true,
  cartOpen = true,
  shop: currentShop = shop,
}: {
  customer?: Customer | null
  blockedReason?: string | null
  onCreateOrder?: jest.Mock
  lines?: typeof cart.lines
  yourUsual?: YourUsual | null
  menuItems?: MenuItem[]
  modifierOptions?: ModifierOption[]
  autoPlace?: boolean
  cartOpen?: boolean
  shop?: Shop
} = {}) {
  mockedUseShopCart.mockReturnValue({ ...cart, lines })
  mockedUseCartPreview.mockReturnValue({
    preview: { ...readyPreview, checkout_blocked_reason: blockedReason },
    loyalty: null,
    loading: false,
    error: null,
    refresh: jest.fn(),
  })

  const element = (
    <OrderPageClient
      shop={currentShop}
      pollMenu={false}
      categories={[]}
      items={menuItems}
      modifierGroups={[]}
      modifierOptions={modifierOptions}
      itemModifierLinks={[]}
      customer={currentCustomer}
      reorderOrder={null}
      reorderCount={0}
      favoriteIds={[]}
      recentOrders={[]}
      yourUsual={yourUsual}
      cartOpen={cartOpen}
      autoPlace={autoPlace}
      onCreateOrder={onCreateOrder}
    />
  )
  const view = render(element)
  return {
    onCreateOrder,
    rerender(nextLines: typeof cart.lines) {
      mockedUseShopCart.mockReturnValue({ ...cart, lines: nextLines })
      view.rerender(element)
    },
  }
}

beforeEach(() => {
  jest.clearAllMocks()
  window.history.replaceState(null, '', '/do-eat-ie?cart=1&place=1')
})

test('auto-places a ready order once for a signed-in customer', async () => {
  const { onCreateOrder } = renderOrder()

  await waitFor(() => expect(onCreateOrder).toHaveBeenCalledTimes(1))
  expect(onCreateOrder).toHaveBeenCalledWith({
    shop_id: 'shop-1',
    shop_slug: 'main',
    pickup_type: 'asap',
    redeem_loyalty: false,
    items: [{ menu_item_id: 'latte', quantity: 1, modifier_option_ids: ['oat'] }],
  })
  expect(window.location.search).toBe('?cart=1')
})

test('the menu clears the tab bar by the bar height, the safe area, and 12px', () => {
  renderOrder({ customer: null, lines: [] })
  expect(screen.getByRole('main')).toHaveClass('pb-tab-clear')
})

test('does not auto-place without a customer', () => {
  const { onCreateOrder } = renderOrder({ customer: null })

  expect(onCreateOrder).not.toHaveBeenCalled()
})

test('does not auto-place when checkout is blocked', () => {
  const { onCreateOrder } = renderOrder({ blockedReason: 'shop_closed' })

  expect(onCreateOrder).not.toHaveBeenCalled()
})

test('Order again refills the bag and does not place the order', () => {
  const { onCreateOrder } = renderOrder({
    lines: [],
    autoPlace: false,
    cartOpen: false,
    menuItems: [{ id: 'latte', name: 'Latte', is_active: true, is_86ed: false, price_cents: 450 } as MenuItem],
    modifierOptions: [{ id: 'oat', name: 'Oat', is_active: true } as ModifierOption],
    yourUsual: {
      latest_order: {
        id: 'o1',
        shop_id: 'shop-1',
        total_cents: 450,
        currency: 'EUR',
        items: [
          {
            item_id: 'latte',
            quantity: 1,
            item_name_snapshot: 'Latte',
            modifiers: [{ option_id: 'oat', option_name_snapshot: 'Oat' }],
          },
        ],
      },
      recent_orders: [],
      usuals: [],
    } as unknown as YourUsual,
  })

  fireEvent.click(screen.getByRole('button', { name: 'Order again' }))

  expect(cart.replace).toHaveBeenCalledWith([{ itemId: 'latte', quantity: 1, modifierIds: ['oat'] }])
  expect(onCreateOrder).not.toHaveBeenCalled()
})

function drink(partial: Partial<MenuItem> & Pick<MenuItem, 'id' | 'name'>): MenuItem {
  return {
    shop_id: 'shop-1',
    category_id: null,
    description: null,
    price_cents: 280,
    image_url: null,
    is_active: true,
    is_86ed: false,
    prep_time_min: 4,
    sort_order: 0,
    created_at: '',
    updated_at: '',
    ...partial,
  }
}

const openOrdering = {
  status: 'open' as const,
  accepting_pickup: true,
  asap_available: true,
  open_now: true,
  today: { is_open: true, open: '08:00', close: '18:00' },
}

test('shows a sold-out item on the menu and does not offer to add it', () => {
  renderOrder({
    lines: [],
    autoPlace: false,
    cartOpen: false,
    customer: null,
    menuItems: [drink({ id: 'latte', name: 'Latte' }), drink({ id: 'croissant', name: 'Butter croissant', is_86ed: true })],
  })

  expect(screen.getByText('Sold out')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Butter croissant' })).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Add Butter croissant' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add Latte' })).toBeEnabled()
})

test('shows the owner prep time on the menu', () => {
  renderOrder({
    lines: [],
    autoPlace: false,
    cartOpen: false,
    customer: null,
    shop: { ...shop, prep_time_buffer_minutes: 15, ordering: openOrdering },
  })

  expect(screen.getByTestId('menu-prep-time')).toHaveTextContent('Ready in about 15 min')
})

test('shows the paused banner and hides prep time', () => {
  const { onCreateOrder } = renderOrder({
    shop: {
      ...shop,
      prep_time_buffer_minutes: 15,
      ordering: { ...openOrdering, status: 'not_accepting', accepting_pickup: false, asap_available: false },
    },
  })

  expect(screen.getByRole('status')).toHaveTextContent('Not taking orders right now')
  expect(screen.queryByTestId('menu-prep-time')).not.toBeInTheDocument()
  expect(onCreateOrder).not.toHaveBeenCalled()
})

test('does not auto-place an item added after the initial cart was empty', () => {
  const { onCreateOrder, rerender } = renderOrder({ lines: [] })

  expect(onCreateOrder).not.toHaveBeenCalled()
  rerender(cart.lines)
  expect(onCreateOrder).not.toHaveBeenCalled()
})
