import { getMenuItemImage, hasMultipleCategories, itemHasRequiredChoice, menuItemCaption, storefrontItemName, storefrontCategoryName } from './storefront-menu'
import type { ItemModifierLink, ModifierGroup, ModifierOption } from '@/types'

describe('customer menu presentation', () => {
  test.each([
    ['Latte', '/menu/latte.jpg', '72% 62%', '78% 55%'],
    [' CORTADO ', '/menu/cortado.jpg', 'center', '50% 40%'],
    ['Cafe con leche', '/menu/cafe-con-leche.jpg', 'center', 'center'],
    ['Café con leche', '/menu/cafe-con-leche.jpg', 'center', 'center'],
  ])('uses a hosted fallback for %s', (name, src, cardPosition, sheetPosition) => {
    expect(getMenuItemImage({ name, image_url: null })).toEqual({ src, cardPosition, sheetPosition })
    expect(getMenuItemImage({ name, image_url: '' })).toEqual({ src, cardPosition, sheetPosition })
  })

  test('keeps an existing product photo and its default positioning', () => {
    const src = 'https://api.example.com/rails/active_storage/photo.jpg'
    expect(getMenuItemImage({ name: 'Latte', image_url: src })).toEqual({ src })
  })

  test('does not invent photos for other drinks', () => {
    expect(getMenuItemImage({ name: 'Mocha', image_url: null })).toBeNull()
  })

  test('only accents the requested item and category display names', () => {
    expect(storefrontItemName('Cafe con leche')).toBe('Café con leche')
    expect(storefrontItemName('Café con leche')).toBe('Café con leche')
    expect(storefrontItemName('Cafe especial')).toBe('Cafe especial')
    expect(storefrontCategoryName('Cafe')).toBe('Café')
    expect(storefrontCategoryName('Cafe especial')).toBe('Cafe especial')
  })

  test('hides category headings unless the menu has multiple visible sections', () => {
    expect(hasMultipleCategories(0)).toBe(false)
    expect(hasMultipleCategories(1)).toBe(false)
    expect(hasMultipleCategories(2)).toBe(true)
  })
})

const size = { id: 'size', shop_id: 'shop', name: 'Size', min_select: 1, max_select: 1, sort_order: 0, created_at: '' } satisfies ModifierGroup
const milk = { id: 'milk', shop_id: 'shop', name: 'Milk', min_select: 1, max_select: 1, sort_order: 1, created_at: '' } satisfies ModifierGroup
const milks = ['Whole', 'Skimmed', 'Semi-skimmed', 'Lactose-free', 'Soy', 'Oat', 'Almond'].map((name, sort_order) => ({
  id: name, group_id: 'milk', name, price_cents: 0, is_active: true, sort_order, created_at: '',
})) satisfies ModifierOption[]
const sizes = [
  { id: 'small', group_id: 'size', name: 'Small', price_cents: 0, is_active: true, sort_order: 0, created_at: '' },
  { id: 'large', group_id: 'size', name: 'Large', price_cents: 80, is_active: true, sort_order: 1, created_at: '' },
] satisfies ModifierOption[]

describe('menu row captions', () => {
  test('joins a two-option group and a counted group', () => {
    expect(menuItemCaption([milk, size], [...milks, ...sizes])).toBe('Small or large · 7 milks')
  })

  test('uses only the groups the item actually has', () => {
    expect(menuItemCaption([milk], milks)).toBe('7 milks')
    expect(menuItemCaption([], milks)).toBeNull()
  })

  test('treats a required link or a minimum selection as a required choice', () => {
    const required = { id: 'l1', item_id: 'latte', group_id: 'size', is_required: true, created_at: '' } satisfies ItemModifierLink
    const optional = { id: 'l2', item_id: 'tea', group_id: 'milk', is_required: false, created_at: '' } satisfies ItemModifierLink
    expect(itemHasRequiredChoice('latte', [required], [size])).toBe(true)
    expect(itemHasRequiredChoice('tea', [optional], [{ ...milk, min_select: 0 }])).toBe(false)
    expect(itemHasRequiredChoice('tea', [optional], [milk])).toBe(true)
    expect(itemHasRequiredChoice('infusion', [], [milk])).toBe(false)
  })
})
