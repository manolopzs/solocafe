import type { ItemModifierLink, MenuItem, ModifierGroup, ModifierOption } from '@/types'

type MenuItemImage = {
  src: string
  cardPosition?: string
  sheetPosition?: string
}

export function getMenuItemImage(item: Pick<MenuItem, 'name' | 'image_url'>): MenuItemImage | null {
  if (item.image_url) return { src: item.image_url }

  const name = item.name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  switch (name) {
    case 'latte':
      return { src: '/menu/latte.jpg', cardPosition: '72% 62%', sheetPosition: '78% 55%' }
    case 'cortado':
      return { src: '/menu/cortado.jpg', cardPosition: 'center', sheetPosition: '50% 40%' }
    case 'cafe con leche':
      return { src: '/menu/cafe-con-leche.jpg', cardPosition: 'center', sheetPosition: 'center' }
    default:
      return null
  }
}

const CUTOUTS: Record<string, string> = {
  latte: '/menu/cutouts/latte.png',
  cortado: '/menu/cutouts/cortado.png',
  'cafe con leche': '/menu/cutouts/cafe-con-leche.png',
}

function normalizedName(name: string) {
  return name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/**
 * A licensed cut-out (cup and saucer on transparent, see public/menu/cutouts/CREDITS.md)
 * for a menu item, shown on a surface tile. Only when the shop hasn't uploaded its own photo.
 */
export function getMenuItemCutout(item: Pick<MenuItem, 'name' | 'image_url'>): string | null {
  if (item.image_url) return null
  return CUTOUTS[normalizedName(item.name)] ?? null
}

/** Up to `limit` cut-outs from a shop's real menu, in menu order, for its Inicio card. */
export function shopCutouts(items: Pick<MenuItem, 'name' | 'image_url' | 'is_active' | 'is_86ed' | 'sort_order'>[], limit = 3): string[] {
  const seen = new Set<string>()
  for (const item of [...items].sort((a, b) => a.sort_order - b.sort_order)) {
    if (!item.is_active) continue
    const cutout = getMenuItemCutout(item)
    if (cutout) seen.add(cutout)
    if (seen.size === limit) break
  }
  return [...seen]
}

export function storefrontItemName(name: string): string {
  return name === 'Cafe con leche' ? 'Café con leche' : name
}

export function storefrontCategoryName(name: string): string {
  return name === 'Cafe' ? 'Café' : name
}

export function hasMultipleCategories(categoryCount: number): boolean {
  return categoryCount > 1
}

/**
 * One caption from the item's real modifier groups.
 * Two options read as "Small or large"; longer groups read as a count, "7 milks".
 */
export function menuItemCaption(groups: ModifierGroup[], options: ModifierOption[]): string | null {
  const parts = [...groups]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((group) => captionForGroup(group, options.filter((option) => option.group_id === group.id && option.is_active !== false)))
    .filter((part): part is string => part !== null)
  return parts.length > 0 ? parts.join(' · ') : null
}

function captionForGroup(group: ModifierGroup, options: ModifierOption[]): string | null {
  const names = [...options]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((option) => option.name.trim())
    .filter(Boolean)
  if (names.length === 0) return null
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} or ${names[1].toLocaleLowerCase()}`
  return `${names.length} ${pluralLabel(group.name)}`
}

function pluralLabel(name: string): string {
  const lower = name.trim().toLocaleLowerCase()
  if (!lower) return 'options'
  if (/(s|x|z|ch|sh)$/i.test(lower)) return `${lower}es`
  return `${lower}s`
}

/** True when the item cannot be added until the customer picks an option. */
export function itemHasRequiredChoice(itemId: string, links: ItemModifierLink[], groups: ModifierGroup[]): boolean {
  return links.some((link) => {
    if (link.item_id !== itemId) return false
    if (link.is_required) return true
    const group = groups.find((candidate) => candidate.id === link.group_id)
    return (group?.min_select ?? 0) > 0
  })
}
