/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react'
import { ProductCard } from './product-card'
import { menuItemsInDisplayOrder } from './menu-tile-image'
import { BagBar } from './bag-bar'
import { useShopCart } from './hooks/use-shop-cart'
import type { MenuItem } from '@/types'

const item: MenuItem = {
  id: 'drink', shop_id: 'shop', category_id: 'coffee', name: 'Cafe con leche',
  description: null, price_cents: 300, image_url: null, is_active: true,
  is_86ed: false, prep_time_min: 2, sort_order: 0, created_at: '', updated_at: '',
}
const formatPrice = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`

function card(props: Partial<Parameters<typeof ProductCard>[0]> = {}) {
  return render(
    <ProductCard item={item} isFavorite={false} showFavorite={false} onClick={() => {}}
      onToggleFavorite={() => {}} formatPrice={formatPrice} {...props} />,
  )
}

/** Same wiring as OrderPageClient: the card reflects the bag line without options. */
function CardWithBag({ shopId }: { shopId: string }) {
  const cart = useShopCart(shopId)
  const index = cart.lines.findIndex((line) => line.itemId === item.id && line.modifierIds.length === 0)
  const quantity = index === -1 ? 0 : cart.lines[index].quantity
  return (
    <ProductCard item={item} isFavorite={false} showFavorite={false} onClick={() => {}}
      onToggleFavorite={() => {}} formatPrice={formatPrice}
      quantity={quantity}
      onQuickAdd={() => cart.add(item.id, 1, [])}
      onDecrement={() => cart.setQuantity(index, quantity - 1)} />
  )
}

beforeEach(() => window.localStorage.clear())

test('a sold-out item is greyed, labeled, and cannot be added', () => {
  const onClick = jest.fn()
  const onQuickAdd = jest.fn()
  card({
    item: { ...item, name: 'Butter croissant', is_86ed: true },
    onClick,
    onQuickAdd,
    onDecrement: () => {},
  })

  const row = screen.getByTestId('menu-text-row')
  expect(row).toHaveAttribute('data-sold-out', 'true')
  expect(screen.getByRole('heading', { name: 'Butter croissant' })).toHaveClass('text-muted-foreground')
  expect(screen.getByText('Sold out')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Butter croissant' })).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Add Butter croissant' })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Butter croissant' }))
  expect(onClick).not.toHaveBeenCalled()
  expect(onQuickAdd).not.toHaveBeenCalled()
})

test('shows the + disc until the item is in the bag', () => {
  card({ onQuickAdd: () => {}, onDecrement: () => {} })
  expect(screen.getByRole('button', { name: 'Add Café con leche' })).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'Quantity of Café con leche' })).not.toBeInTheDocument()
})

test('shows a stepper with the bag quantity and keeps the full price visible', () => {
  const onQuickAdd = jest.fn()
  const onDecrement = jest.fn()
  card({ quantity: 2, onQuickAdd, onDecrement })
  const group = screen.getByRole('group', { name: 'Quantity of Café con leche' })
  expect(group).toHaveTextContent('2')
  expect(screen.getByText('3,00 €').textContent).toBe('3,00 €')
  fireEvent.click(screen.getByRole('button', { name: 'Add Café con leche' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove Café con leche' }))
  expect(onQuickAdd).toHaveBeenCalledTimes(1)
  expect(onDecrement).toHaveBeenCalledTimes(1)
})

test('placeholder-only items use a text row with the same price and stepper', () => {
  const onQuickAdd = jest.fn()
  const onDecrement = jest.fn()
  card({ item: { ...item, name: 'Herbal tea' }, quantity: 2, onQuickAdd, onDecrement })

  const row = screen.getByTestId('menu-text-row')
  expect(row).toHaveClass('min-h-[72px]', 'w-full', 'bg-transparent')
  expect(row).not.toHaveClass('ring-2')
  expect(row.querySelector('img')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Herbal tea' })).toBeInTheDocument()
  expect(screen.getByText('3,00 €')).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Quantity of Herbal tea' })).toHaveTextContent('2')
  fireEvent.click(screen.getByRole('button', { name: 'Add Herbal tea' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove Herbal tea' }))
  expect(onQuickAdd).toHaveBeenCalledTimes(1)
  expect(onDecrement).toHaveBeenCalledTimes(1)
})

test('mixed categories keep photo tiles first and preserve order within each layout', () => {
  const items = [
    { id: 'text-1', name: 'Herbal tea', image_url: null },
    { id: 'photo-1', name: 'House special', image_url: '/house-special.jpg' },
    { id: 'text-2', name: 'Sparkling water', image_url: null },
    { id: 'cutout-1', name: 'Latte', image_url: null },
  ]

  expect(menuItemsInDisplayOrder(items).map((item) => item.id)).toEqual([
    'photo-1',
    'cutout-1',
    'text-1',
    'text-2',
  ])
})

test('a required choice keeps the + disc and opens the sheet instead of adding', () => {
  const onClick = jest.fn()
  const onQuickAdd = jest.fn()
  card({ requiresChoice: true, quantity: 1, onQuickAdd, onDecrement: () => {}, onClick })
  const add = screen.getByRole('button', { name: 'Add Café con leche' })
  expect(screen.queryByRole('group', { name: 'Quantity of Café con leche' })).not.toBeInTheDocument()
  fireEvent.click(add)
  expect(onClick).toHaveBeenCalledTimes(1)
  expect(onQuickAdd).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Café con leche' }))
  expect(onClick).toHaveBeenCalledTimes(2)
})

test('add, increment and decrement to zero follow the real bag', () => {
  render(<CardWithBag shopId="stepper-shop" />)
  act(() => fireEvent.click(screen.getByRole('button', { name: 'Add Café con leche' })))
  expect(screen.getByTestId('quick-add-quantity')).toHaveTextContent('1')

  act(() => fireEvent.click(screen.getByRole('button', { name: 'Add Café con leche' })))
  expect(screen.getByTestId('quick-add-quantity')).toHaveTextContent('2')

  act(() => fireEvent.click(screen.getByRole('button', { name: 'Remove Café con leche' })))
  expect(screen.getByTestId('quick-add-quantity')).toHaveTextContent('1')

  act(() => fireEvent.click(screen.getByRole('button', { name: 'Remove Café con leche' })))
  expect(screen.queryByTestId('quick-add-quantity')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add Café con leche' })).toBeInTheDocument()
  expect(JSON.parse(window.localStorage.getItem('solocafe.cart.stepper-shop') ?? '{}').lines).toEqual([])
})

test('the bag bar slides up once and its badge pops on every add', () => {
  const { rerender } = render(<BagBar count={1} total="3,00 €" onOpen={() => {}} />)
  const bar = () => screen.getByRole('button', { name: /View order/ })
  const badge = () => screen.getByText('1', { selector: 'span' })
  expect(bar().className).toMatch(/animate-bar-in/)
  expect(badge().className).not.toMatch(/animate-badge-pop/)
  rerender(<BagBar count={2} total="6,00 €" onOpen={() => {}} pulseKey={1} />)
  expect(screen.getByText('2', { selector: 'span' }).className).toMatch(/animate-badge-pop/)
  expect(bar()).toHaveAttribute('data-pulse', 'true')
})
