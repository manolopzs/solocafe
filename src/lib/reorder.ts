import type { MenuItem, ModifierOption, Order } from '@/types'

export interface BagLine {
  itemId: string
  quantity: number
  modifierIds: string[]
  name: string
  optionNames: string[]
}

export interface ReorderBag {
  lines: BagLine[]
  skippedItems: number
  skippedOptions: number
}

function emptyBag(): ReorderBag {
  return { lines: [], skippedItems: 0, skippedOptions: 0 }
}

/**
 * The part of a past order that can go back in the bag today: the same shop, items
 * still on the menu and not sold out, and modifier options that still exist.
 * Anything else is left out instead of failing the whole "Repetir".
 */
export function reorderableOrder(
  order: Order | null,
  shopId: string,
  menu: { items: MenuItem[]; modifierOptions: ModifierOption[] },
): Order | null {
  if (!order || order.shop_id !== shopId) return null
  const items = new Map(menu.items.map((item) => [item.id, item]))
  const options = new Map(menu.modifierOptions.map((option) => [option.id, option]))
  const kept = (order.items ?? []).filter((line) => {
    const item = items.get(line.item_id)
    if (!item || !item.is_active || item.is_86ed) return false
    return (line.modifiers ?? []).every((modifier) => optionStillSold(options.get(modifier.option_id)))
  })
  if (kept.length === 0) return null
  return { ...order, items: kept }
}

/** The public menu omits is_active when an option is still sold. Only an explicit false removes it. */
function optionStillSold(option: ModifierOption | undefined): option is ModifierOption {
  return option != null && option.is_active !== false
}

function availableItem(items: Map<string, MenuItem>, itemId: string) {
  const item = items.get(itemId)
  if (!item || !item.is_active || item.is_86ed) return null
  return item
}

/**
 * Bag lines for one tap of "Order again" or a recent order. Unavailable items
 * are left out. Unavailable options are left off the line that stays.
 */
export function bagLinesFromOrder(
  order: Order | null,
  shopId: string,
  menu: { items: MenuItem[]; modifierOptions: ModifierOption[] },
): ReorderBag {
  if (!order || order.shop_id !== shopId) return emptyBag()
  const items = new Map(menu.items.map((item) => [item.id, item]))
  const options = new Map(menu.modifierOptions.map((option) => [option.id, option]))
  const lines: BagLine[] = []
  let skippedItems = 0
  let skippedOptions = 0

  for (const line of order.items ?? []) {
    if (!availableItem(items, line.item_id) || line.quantity < 1) {
      skippedItems += 1
      continue
    }
    const optionNames: string[] = []
    const modifierIds: string[] = []
    for (const modifier of line.modifiers ?? []) {
      const option = options.get(modifier.option_id)
      if (!optionStillSold(option)) {
        skippedOptions += 1
        continue
      }
      modifierIds.push(modifier.option_id)
      optionNames.push(modifier.option_name_snapshot || option.name)
    }
    lines.push({
      itemId: line.item_id,
      quantity: line.quantity,
      modifierIds,
      name: line.item_name_snapshot,
      optionNames,
    })
  }

  return { lines, skippedItems, skippedOptions }
}

export function reorderSkipMessage(skippedItems: number, skippedOptions: number): string | null {
  if (skippedOptions > 0) return 'Some options changed'
  if (skippedItems === 1) return '1 item is no longer available'
  if (skippedItems > 1) return `${skippedItems} items are no longer available`
  return null
}

export interface UsualBagLine {
  itemId: string
  quantity: number
  modifierIds: string[]
}

/** One tap on a usual: a single item, keeping only options that are still sold. */
export function usualBagLine(
  usual: { menu_item_id: string; modifier_option_ids: string[] },
  menu: { items: MenuItem[]; modifierOptions: ModifierOption[] },
): UsualBagLine | null {
  const items = new Map(menu.items.map((item) => [item.id, item]))
  const item = availableItem(items, usual.menu_item_id)
  if (!item) return null
  const options = new Map(menu.modifierOptions.map((option) => [option.id, option]))
  const modifierIds = usual.modifier_option_ids.filter((id) => optionStillSold(options.get(id)))
  return { itemId: item.id, quantity: 1, modifierIds }
}
