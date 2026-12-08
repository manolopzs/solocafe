'use client'

import { PhosphorIcon } from '@/components/icons/phosphor'
import { vibrate } from '@/lib/vibrate'
import { storefrontItemName } from '@/lib/storefront-menu'
import type { MenuItem } from '@/types'

/**
 * One typographic row for every menu item: name and price, an optional
 * modifier caption, and the same 36px "+" disc.
 */
export function ProductCard({
  item,
  caption,
  requiresChoice = false,
  isFavorite,
  showFavorite,
  onClick,
  onQuickAdd,
  quantity = 0,
  onDecrement,
  onToggleFavorite,
  formatPrice,
}: {
  item: MenuItem
  caption?: string | null
  /** Opens the sheet instead of adding, when the item has a required choice. */
  requiresChoice?: boolean
  isFavorite: boolean
  showFavorite: boolean
  onClick: () => void
  onQuickAdd?: () => void
  /** Units of this item (without options) already in the bag. */
  quantity?: number
  onDecrement?: () => void
  onToggleFavorite: () => void
  formatPrice: (cents: number) => string
}) {
  const displayName = storefrontItemName(item.name)
  const soldOut = item.is_86ed
  const showAdd = !soldOut && Boolean(requiresChoice || onQuickAdd)

  return (
    <article
      className="flex min-h-[72px] w-full items-center gap-2 bg-transparent"
      data-testid="menu-text-row"
      data-sold-out={soldOut ? 'true' : undefined}
    >
      <button
        type="button"
        onClick={soldOut ? undefined : onClick}
        disabled={soldOut}
        aria-label={displayName}
        className="flex min-h-[72px] min-w-0 flex-1 items-center py-3 text-left touch-manipulation disabled:cursor-not-allowed"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <h3 className={['min-w-0 break-words text-h3', soldOut ? 'text-muted-foreground opacity-60' : 'text-foreground'].join(' ')}>
              {displayName}
            </h3>
            <span className={['shrink-0 text-price tabular-nums', soldOut ? 'text-muted-foreground opacity-60' : 'text-foreground'].join(' ')}>
              {formatPrice(item.price_cents)}
            </span>
          </span>
          {soldOut ? (
            <span className="mt-0.5 block text-[13px] font-semibold leading-[18px] text-foreground">Sold out</span>
          ) : (
            caption && (
              <span className="mt-0.5 block text-[13px] leading-[18px] text-muted-foreground">{caption}</span>
            )
          )}
        </span>
      </button>
      {showFavorite && !soldOut && (
        <button
          type="button"
          onClick={onToggleFavorite}
          className="flex h-11 w-11 shrink-0 items-center justify-center touch-manipulation"
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          <PhosphorIcon
            name="heart"
            weight={isFavorite ? 'fill' : 'regular'}
            className={['h-4 w-4', isFavorite ? 'text-danger' : 'text-muted-foreground'].join(' ')}
          />
        </button>
      )}
      {showAdd && (
        <QuickAddControl
          name={displayName}
          quantity={requiresChoice ? 0 : quantity}
          onAdd={requiresChoice ? onClick : onQuickAdd!}
          onDecrement={requiresChoice ? undefined : onDecrement}
        />
      )}
    </article>
  )
}

/**
 * Elevated "+" disc (36px, 44px tap area, card shadow) that grows into a
 * 108px "- n +" counter in 200ms once the item is in the bag.
 */
function QuickAddControl({
  name,
  quantity,
  onAdd,
  onDecrement,
}: {
  name: string
  quantity: number
  onAdd: () => void
  onDecrement?: () => void
}) {
  const expanded = quantity > 0 && Boolean(onDecrement)

  const handleAdd = () => {
    vibrate(10)
    onAdd()
  }

  const handleDecrement = () => {
    vibrate(10)
    onDecrement?.()
  }

  return (
    <div
      role={expanded ? 'group' : undefined}
      aria-label={expanded ? `Quantity of ${name}` : undefined}
      className={[
        'flex h-9 items-center justify-end rounded-full bg-surface-elevated text-foreground shadow-card transition-[width] duration-200 ease-out-soft',
        expanded ? 'w-[108px]' : 'w-9',
      ].join(' ')}
    >
      {expanded && (
        <>
          <button
            type="button"
            onClick={handleDecrement}
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full touch-manipulation after:absolute after:-inset-1 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated"
            aria-label={`Remove ${name}`}
          >
            {quantity <= 1 ? (
              <PhosphorIcon name="trash" className="h-4 w-4" />
            ) : (
              <PhosphorIcon name="minus" className="h-4 w-4" />
            )}
          </button>
          <span className="min-w-6 flex-1 text-center text-base font-semibold tabular-nums" aria-live="polite" data-testid="quick-add-quantity">
            {quantity}
          </span>
        </>
      )}
      <button
        type="button"
        onClick={handleAdd}
        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full touch-manipulation after:absolute after:-inset-1 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-surface-elevated"
        aria-label={`Add ${name}`}
      >
        <span
          className={[
            'flex h-9 w-9 items-center justify-center rounded-full',
            expanded ? 'bg-foreground text-background' : 'bg-surface-elevated text-foreground',
          ].join(' ')}
        >
          <PhosphorIcon name="plus" className="h-4 w-4" />
        </span>
      </button>
    </div>
  )
}
