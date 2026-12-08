'use client'

import { Button } from '@/components/ui/button'
import { PhosphorIcon } from '@/components/icons/phosphor'
import { bagLinesFromOrder, reorderSkipMessage, usualBagLine, type BagLine } from '@/lib/reorder'
import { formatMoney } from '@/lib/ordering'
import { storefrontItemName } from '@/lib/storefront-menu'
import type { MenuItem, ModifierOption, Order, YourUsualItem } from '@/types'

export function YourUsual({
  shopId,
  currency,
  locale,
  latestOrder,
  recentOrders,
  usuals,
  items,
  modifierOptions,
  onReorder,
  onAddUsual,
}: {
  shopId: string
  currency: string
  locale?: string
  latestOrder: Order | null
  recentOrders: Order[]
  usuals: YourUsualItem[]
  items: MenuItem[]
  modifierOptions: ModifierOption[]
  onReorder: (lines: BagLine[], message: string | null) => void
  onAddUsual: (line: { itemId: string; quantity: number; modifierIds: string[] }) => void
}) {
  const menu = { items, modifierOptions }
  const card = latestOrder ? bagLinesFromOrder(latestOrder, shopId, menu) : null
  const skipMessage = card ? reorderSkipMessage(card.skippedItems, card.skippedOptions) : null
  const showCard = Boolean(latestOrder && card && card.lines.length > 0)
  const visibleRecent = recentOrders.filter((order) => bagLinesFromOrder(order, shopId, menu).lines.length > 0)
  const visibleUsuals = usuals.flatMap((usual) => {
    const line = usualBagLine(usual, menu)
    return line ? [{ usual, line }] : []
  })
  if (!showCard && visibleRecent.length === 0 && visibleUsuals.length === 0) return null

  const reorder = (order: Order) => {
    const bag = bagLinesFromOrder(order, shopId, menu)
    onReorder(bag.lines, reorderSkipMessage(bag.skippedItems, bag.skippedOptions))
  }

  return (
    <section className="phone-col px-5 pt-5" aria-label="Your usual" data-testid="your-usual">
      {showCard && latestOrder && card && (
        <article className="glass glass-flat rounded-glass-panel p-4 text-glass-text">
          <p className="text-caption text-glass-text-secondary">Your usual</p>
          {card.lines.length > 0 && (
            <ul className="mt-2 space-y-2">
              {card.lines.map((line, index) => (
                <li key={`${line.itemId}:${line.modifierIds.join(',')}:${index}`}>
                  <p className="text-h3 text-glass-text">{lineLabel(line)}</p>
                  {line.optionNames.length > 0 && (
                    <p className="text-[13px] leading-[18px] text-glass-text-secondary">{line.optionNames.join(', ')}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-body-sm tabular-nums text-glass-text">
            {formatMoney(latestOrder.total_cents, latestOrder.currency || currency, locale)}
          </p>
          {skipMessage && (
            <p className="mt-1 truncate text-[13px] leading-[18px] text-glass-text-secondary">{skipMessage}</p>
          )}
          <Button
            type="button"
            variant="espresso"
            size="lg"
            className="mt-3 w-full"
            disabled={card.lines.length === 0}
            onClick={() => reorder(latestOrder)}
          >
            Order again
          </Button>
        </article>
      )}

      {visibleRecent.length > 0 && (
        <div className="pt-4">
          <h2 className="text-sm font-medium text-glass-text-secondary">Recent</h2>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {visibleRecent.map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => reorder(order)}
                className="glass glass-flat max-w-[220px] shrink-0 rounded-glass-bar px-4 py-2 text-left text-sm font-semibold text-glass-text active:scale-[0.98]"
              >
                <span className="line-clamp-1">{recentLabel(order, shopId, menu)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {visibleUsuals.length > 0 && (
        <div className="pt-4">
          <h2 className="text-sm font-medium text-glass-text-secondary">Your usuals</h2>
          <ul className="mt-1">
            {visibleUsuals.map(({ usual, line }) => {
              const name = storefrontItemName(items.find((item) => item.id === usual.menu_item_id)?.name ?? usual.name)
              const detail = keptOptionNames(usual, line.modifierIds)
              return (
                <li key={usual.menu_item_id} className="flex min-h-14 items-center gap-3">
                  <div className="min-w-0 flex-1 py-2">
                    <p className="truncate text-h3 text-foreground">{name}</p>
                    {detail.length > 0 && (
                      <p className="truncate text-[13px] leading-[18px] text-muted-foreground">{detail.join(' · ')}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Add ${name}`}
                    onClick={() => onAddUsual({ itemId: line.itemId, quantity: line.quantity, modifierIds: line.modifierIds })}
                    className="flex h-11 w-11 shrink-0 items-center justify-center touch-manipulation"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-elevated text-foreground shadow-card">
                      <PhosphorIcon name="plus" className="h-4 w-4" />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}

function lineLabel(line: BagLine) {
  const name = storefrontItemName(line.name)
  return line.quantity > 1 ? `${line.quantity} × ${name}` : name
}

function recentLabel(
  order: Order,
  shopId: string,
  menu: { items: MenuItem[]; modifierOptions: ModifierOption[] },
) {
  const lines = bagLinesFromOrder(order, shopId, menu).lines
  if (lines.length === 0) return 'Previous order'
  if (lines.length === 1) {
    const line = lines[0]
    const name = storefrontItemName(line.name)
    return line.optionNames.length > 0 ? `${name} · ${line.optionNames.join(', ')}` : name
  }
  return lines.map((line) => storefrontItemName(line.name)).join(', ')
}

function keptOptionNames(usual: YourUsualItem, modifierIds: string[]) {
  const kept = new Set(modifierIds)
  return usual.modifier_option_ids.flatMap((id, index) => {
    if (!kept.has(id)) return []
    const name = usual.modifier_names[index]
    return name ? [name] : []
  })
}
