import { bagLinesFromOrder, reorderSkipMessage, reorderableOrder, usualBagLine } from './reorder'
import type { MenuItem, ModifierOption, Order } from '@/types'

const item = (id: string, extra: Partial<MenuItem> = {}) => ({ id, is_active: true, is_86ed: false, ...extra }) as MenuItem
const option = (id: string, is_active = true) => ({ id, is_active }) as ModifierOption
const line = (item_id: string, optionIds: string[] = []) => ({
  item_id,
  quantity: 1,
  item_name_snapshot: item_id,
  modifiers: optionIds.map((option_id) => ({ option_id })),
})
const order = (items: ReturnType<typeof line>[], shop_id = 'shop-1') => ({ id: 'o1', shop_id, items }) as unknown as Order

const menu = {
  items: [item('latte'), item('cortado'), item('agotado', { is_86ed: true }), item('retirado', { is_active: false })],
  modifierOptions: [option('avena'), option('vieja', false)],
}

describe('reorderableOrder', () => {
  it('keeps every line that can still be ordered', () => {
    const past = order([line('latte', ['avena']), line('cortado')])
    expect(reorderableOrder(past, 'shop-1', menu)?.items).toHaveLength(2)
  })

  it('skips sold-out, removed or unknown items and lines with a retired option', () => {
    const past = order([line('latte'), line('agotado'), line('retirado'), line('borrado'), line('cortado', ['vieja'])])
    expect(reorderableOrder(past, 'shop-1', menu)?.items?.map((l) => l.item_id)).toEqual(['latte'])
  })

  it('keeps options the storefront lists without an is_active field', () => {
    const bare = {
      items: [item('latte')],
      modifierOptions: [{ id: 'large' }, { id: 'oat' }] as ModifierOption[],
    }
    const past = order([line('latte', ['large', 'oat'])])
    expect(reorderableOrder(past, 'shop-1', bare)?.items?.[0].modifiers?.map((modifier) => modifier.option_id)).toEqual([
      'large',
      'oat',
    ])
  })

  it('returns null when nothing is left, the order is from another shop, or there is no order', () => {
    expect(reorderableOrder(order([line('agotado')]), 'shop-1', menu)).toBeNull()
    expect(reorderableOrder(order([line('latte')], 'shop-2'), 'shop-1', menu)).toBeNull()
    expect(reorderableOrder(null, 'shop-1', menu)).toBeNull()
  })
})

const named = (item_id: string, optionIds: string[] = [], quantity = 1) => ({
  item_id,
  quantity,
  item_name_snapshot: item_id === 'latte' ? 'Latte' : item_id,
  modifiers: optionIds.map((option_id) => ({
    option_id,
    option_name_snapshot: option_id === 'large' ? 'Large' : option_id === 'oat' ? 'Oat' : option_id,
  })),
})

describe('bagLinesFromOrder', () => {
  const fullMenu = {
    items: [item('latte'), item('cookie'), item('agotado', { is_86ed: true })],
    modifierOptions: [option('large'), option('oat'), option('retired', false)],
  }

  it('maps a past order to bag lines with the same items and options', () => {
    const past = order([named('latte', ['large', 'oat'], 2), named('cookie')])
    const bag = bagLinesFromOrder(past, 'shop-1', fullMenu)

    expect(bag.lines).toEqual([
      { itemId: 'latte', quantity: 2, modifierIds: ['large', 'oat'], name: 'Latte', optionNames: ['Large', 'Oat'] },
      { itemId: 'cookie', quantity: 1, modifierIds: [], name: 'cookie', optionNames: [] },
    ])
    expect(bag.skippedItems).toBe(0)
    expect(bag.skippedOptions).toBe(0)
  })

  it('skips an item that is sold out, inactive, or gone, and drops an option that is gone', () => {
    const past = order([
      named('latte', ['oat', 'retired', 'missing']),
      named('agotado', ['oat']),
      named('gone'),
    ])
    const bag = bagLinesFromOrder(past, 'shop-1', fullMenu)

    expect(bag.lines).toEqual([
      { itemId: 'latte', quantity: 1, modifierIds: ['oat'], name: 'Latte', optionNames: ['Oat'] },
    ])
    expect(bag.skippedItems).toBe(2)
    expect(bag.skippedOptions).toBe(2)
  })

  it('keeps size and milk when the menu option has no is_active field', () => {
    const bare = {
      items: [item('latte')],
      modifierOptions: [{ id: 'large' }, { id: 'oat' }] as ModifierOption[],
    }
    const bag = bagLinesFromOrder(order([named('latte', ['large', 'oat'])]), 'shop-1', bare)
    expect(bag.lines[0].modifierIds).toEqual(['large', 'oat'])
    expect(bag.skippedOptions).toBe(0)
  })

  it('adds nothing when the order is from another shop or missing', () => {
    expect(bagLinesFromOrder(order([named('latte')], 'shop-2'), 'shop-1', fullMenu).lines).toEqual([])
    expect(bagLinesFromOrder(null, 'shop-1', fullMenu)).toEqual({ lines: [], skippedItems: 0, skippedOptions: 0 })
  })
})

describe('reorderSkipMessage', () => {
  it('describes skipped items and options in one short line', () => {
    expect(reorderSkipMessage(0, 0)).toBeNull()
    expect(reorderSkipMessage(1, 0)).toBe('1 item is no longer available')
    expect(reorderSkipMessage(2, 0)).toBe('2 items are no longer available')
    expect(reorderSkipMessage(0, 1)).toBe('Some options changed')
    expect(reorderSkipMessage(1, 2)).toBe('Some options changed')
  })
})

describe('usualBagLine', () => {
  it('adds one of the item with the options that are still on the menu', () => {
    const line = usualBagLine(
      { menu_item_id: 'latte', modifier_option_ids: ['oat', 'retired'] },
      { items: [item('latte')], modifierOptions: [option('oat'), option('retired', false)] },
    )
    expect(line).toEqual({ itemId: 'latte', quantity: 1, modifierIds: ['oat'] })
  })

  it('keeps options that have no is_active field', () => {
    const line = usualBagLine(
      { menu_item_id: 'latte', modifier_option_ids: ['large', 'oat'] },
      { items: [item('latte')], modifierOptions: [{ id: 'large' }, { id: 'oat' }] as ModifierOption[] },
    )
    expect(line?.modifierIds).toEqual(['large', 'oat'])
  })

  it('returns null when the item can no longer be ordered', () => {
    expect(
      usualBagLine(
        { menu_item_id: 'agotado', modifier_option_ids: [] },
        { items: [item('agotado', { is_86ed: true })], modifierOptions: [] },
      ),
    ).toBeNull()
  })
})
