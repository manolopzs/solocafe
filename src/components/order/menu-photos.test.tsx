/** @jest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import { ProductCard } from './product-card'
import { ItemSheet } from './item-sheet'
import { CategoryTabs } from './category-tabs'
import type { MenuItem } from '@/types'

const item: MenuItem = {
  id: 'drink', shop_id: 'shop', category_id: 'coffee', name: 'Cafe con leche',
  description: null, price_cents: 300, image_url: null, is_active: true,
  is_86ed: false, prep_time_min: 2, sort_order: 0, created_at: '', updated_at: '',
}
const formatPrice = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`

test.each(['Latte', 'Cortado', 'Cafe con leche'])('the %s row and sheet stay typographic, with no photo', (name) => {
  const drink = { ...item, name }
  const card = render(<ProductCard item={drink} isFavorite={false} showFavorite={false}
    onClick={() => {}} onToggleFavorite={() => {}} formatPrice={formatPrice} />)
  expect(card.container.querySelector('img')).toBeNull()
  expect(card.getByTestId('menu-text-row')).toHaveClass('min-h-[72px]')
  card.unmount()
  const sheet = render(<ItemSheet item={drink} groups={[]} optionsForGroup={() => []}
    onClose={() => {}} onAdd={() => {}} formatPrice={formatPrice} />)
  expect(sheet.container.querySelector('img')).toBeNull()
  expect(sheet.getByRole('heading', { name: name === 'Cafe con leche' ? 'Café con leche' : name })).toBeInTheDocument()
})

test('displays the accent without changing quick-add or price formatting', () => {
  const onQuickAdd = jest.fn()
  const onClick = jest.fn()
  render(<ProductCard item={item} isFavorite={false} showFavorite={false}
    onClick={onClick} onQuickAdd={onQuickAdd} onToggleFavorite={() => {}} formatPrice={formatPrice} />)
  expect(screen.getByRole('heading', { name: 'Café con leche', hidden: true })).toBeInTheDocument()
  expect(screen.getByText('3,00 €')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Add Café con leche' }))
  expect(onQuickAdd).toHaveBeenCalledTimes(1)
  expect(onClick).not.toHaveBeenCalled()
})

test('an uploaded photo is not shown on the row or in the sheet', () => {
  const drink = { ...item, image_url: '/custom-photo.jpg' }
  const card = render(<ProductCard item={drink} isFavorite={false} showFavorite={false}
    onClick={() => {}} onToggleFavorite={() => {}} formatPrice={formatPrice} />)
  expect(card.container.querySelector('img')).toBeNull()
  expect(card.getByTestId('menu-text-row')).toBeInTheDocument()
  card.unmount()
  const sheet = render(<ItemSheet item={drink} groups={[]} optionsForGroup={() => []}
    onClose={() => {}} onAdd={() => {}} formatPrice={formatPrice} />)
  expect(sheet.container.querySelector('img')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Café con leche' })).toBeInTheDocument()
})

test('category tabs display Café without mutating the stored category', () => {
  const category = { id: 'coffee', shop_id: 'shop', name: 'Cafe', sort_order: 0, is_active: true, created_at: '' }
  const other = { id: 'tea', shop_id: 'shop', name: 'Te', sort_order: 1, is_active: true, created_at: '' }
  render(<CategoryTabs categories={[category, other]} activeId="" onSelect={() => {}} />)
  expect(screen.getByRole('button', { name: 'Café' })).toBeInTheDocument()
  expect(category.name).toBe('Cafe')
})

test('category tabs render nothing when there is only one category', () => {
  const category = { id: 'coffee', shop_id: 'shop', name: 'Cafe', sort_order: 0, is_active: true, created_at: '' }
  const { container } = render(<CategoryTabs categories={[category]} activeId="" onSelect={() => {}} />)
  expect(container.firstChild).toBeNull()
})

test('puts the name on the left, the price on the right, and the + disc beside the price', () => {
  const onQuickAdd = jest.fn()
  const onClick = jest.fn()
  const { container } = render(
    <ProductCard item={item} caption="Small or large · 7 milks" isFavorite={false} showFavorite={false} onClick={onClick}
      onQuickAdd={onQuickAdd} onToggleFavorite={() => {}} formatPrice={formatPrice} />,
  )
  expect(container.querySelector('.aspect-square')).toBeNull()
  const price = screen.getByText('3,00 €')
  const name = screen.getByRole('heading', { name: 'Café con leche' })
  expect(name).not.toContainElement(price)
  expect(price.className).toMatch(/tabular-nums/)
  expect(name.className).toMatch(/text-h3/)
  expect(screen.getByText('Small or large · 7 milks').className).toMatch(/text-muted-foreground/)

  const row = screen.getByRole('button', { name: 'Café con leche' })
  const quickAdd = screen.getByRole('button', { name: 'Add Café con leche' })
  expect(row.compareDocumentPosition(quickAdd) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(row.compareDocumentPosition(price) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  fireEvent.click(quickAdd)
  expect(onQuickAdd).toHaveBeenCalledTimes(1)
  expect(onClick).not.toHaveBeenCalled()
  fireEvent.click(row)
  expect(onClick).toHaveBeenCalledTimes(1)
})

test('an item with no photo and no cut-out uses a text row without an image box', () => {
  const noPhoto: MenuItem = { ...item, id: 'tea', name: 'Te verde', price_cents: 180 }
  const { container } = render(
    <ProductCard item={noPhoto} isFavorite={false} showFavorite={false} onClick={() => {}}
      onQuickAdd={() => {}} onToggleFavorite={() => {}} formatPrice={formatPrice} />,
  )
  expect(container.querySelector('img')).toBeNull()
  expect(container.querySelector('.aspect-square')).toBeNull()
  expect(screen.getByTestId('menu-text-row')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Te verde' })).toBeInTheDocument()
  expect(screen.getByText('1,80 €')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add Te verde' })).toBeInTheDocument()
})
