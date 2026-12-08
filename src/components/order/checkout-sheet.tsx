'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { PhosphorIcon } from '@/components/icons/phosphor'
import { Notice } from '@/components/ui/notice'
import { Sheet } from '@/components/ui/sheet'
import { checkoutBlockedCopy } from '@/lib/ordering'
import { QuantityStepper } from '@/components/order/quantity-stepper'
import { MenuTileImage } from '@/components/order/menu-tile-image'
import type { CartViewLine } from '@/components/order/cart-sheet'
import type { Customer, Shop } from '@/types'

export function CheckoutSheet({
  open,
  onClose,
  shop,
  customer,
  lines,
  total,
  etaMinutes,
  prepMinutes,
  blockedReason,
  previewError,
  onRefreshPreview,
  loading,
  error,
  rewardText,
  redeemLoyalty,
  onRedeemLoyalty,
  onQuantity,
  onRemove,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  shop: Shop
  customer: Customer | null
  lines: CartViewLine[]
  total: string
  etaMinutes?: number
  prepMinutes?: number
  blockedReason: string | null
  previewError?: string | null
  onRefreshPreview?: () => void
  loading: boolean
  error: string | null
  rewardText?: string | null
  redeemLoyalty?: boolean
  onRedeemLoyalty?: (value: boolean) => void
  onQuantity: (index: number, quantity: number) => void
  onRemove: (index: number) => void
  onSubmit: (input: { pickupType: 'asap'; redeemLoyalty?: boolean }) => void
}) {
  const router = useRouter()
  const isSignedIn = customer !== null
  const displayName = customer?.name?.trim() || customer?.email || 'your account'
  const asapBlocked = shop.ordering?.asap_available === false
  const blockedCopy = checkoutBlockedCopy(blockedReason)

  const submit = () => {
    if (!isSignedIn) {
      const next = `/${shop.slug}?cart=1&place=1`
      router.push(`/account/signup?next=${encodeURIComponent(next)}`)
      return
    }

    onSubmit({ pickupType: 'asap', redeemLoyalty })
  }

  const canSubmit = lines.length > 0 && !loading && !blockedReason && !asapBlocked

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Your order"
      position="bottom"
      className="!bg-background sm:left-1/2 sm:right-auto sm:top-auto sm:w-full sm:max-w-[var(--phone-col)] sm:-translate-x-1/2 sm:rounded-t-[24px]"
      footer={
        <div className="space-y-3">
          {(error || previewError) && (
            <Notice tone="danger">
              {error || previewError}
            </Notice>
          )}
          {previewError && onRefreshPreview && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefreshPreview}
              className="w-full"
            >
              Retry
            </Button>
          )}
          {lines.length > 0 && (
            <p className="flex items-baseline justify-between pb-1">
              <span className="text-body text-muted-foreground">Total</span>
              <span className="text-[40px] font-semibold leading-[48px] tracking-[-0.02em] tabular-nums text-foreground">{total}</span>
            </p>
          )}
          <Button
            onClick={() => void submit()}
            disabled={!canSubmit}
            loading={loading || blockedReason === 'checking'}
            variant="cta"
            size="lg"
            className="w-full touch-manipulation"
          >
            Place order · {total}
          </Button>
          <p className="text-center text-body-sm text-muted-foreground">You&apos;ll pay at the counter.</p>
        </div>
      }
    >
      <div className="space-y-3">
        {lines.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-body text-foreground">Your bag is empty</p>
            <p className="mt-1 text-body-sm text-muted-foreground">Add something from the menu.</p>
            <Button asChild variant="espresso" size="lg" className="mt-6 w-full">
              <Link href={`/${shop.slug}`}>Browse the menu</Link>
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {lines.map((line, index) => (
              <li key={line.key} className="flex items-center gap-3 rounded-2xl border border-border bg-surface-elevated py-3 pl-3 pr-4 shadow-card">
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-thumb bg-surface">
                  {line.thumb && <MenuTileImage item={line.thumb} sizes="40px" iconClassName="h-5 w-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold leading-[22px] text-foreground">{line.name}</p>
                  {line.detail && <p className="truncate text-body-sm text-muted-foreground">{line.detail}</p>}
                  {line.unavailable && (
                    <span className="mt-1 inline-flex rounded-full bg-danger/10 px-2.5 py-1 text-xs font-medium text-danger">
                      No longer available
                    </span>
                  )}
                  <p className="mt-0.5 text-sm font-medium tabular-nums text-foreground">{line.lineTotal}</p>
                </div>
                <QuantityStepper
                  value={line.quantity}
                  onDecrease={() => onQuantity(index, line.quantity - 1)}
                  onIncrease={() => onQuantity(index, line.quantity + 1)}
                  removeAtOne={{ label: `Remove ${line.name}`, onRemove: () => onRemove(index) }}
                />
              </li>
            ))}
          </ul>
        )}

        {lines.length > 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-elevated p-4 shadow-card">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pill text-on-pill">
              <PhosphorIcon name="clock" className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-caption text-muted-foreground">Pickup</p>
              <p className="text-body-sm font-semibold text-foreground">
                {prepMinutes !== undefined && prepMinutes > 0
                  ? `Ready in about ${prepMinutes} min`
                  : `As soon as possible${etaMinutes !== undefined && etaMinutes > 0 ? ` · ~${etaMinutes} min` : ''}`}
              </p>
            </div>
          </div>
        )}

        {isSignedIn && (
          <p className="pt-3 text-center text-body-sm text-muted-foreground">
            Ordering as <span className="font-medium text-foreground">{displayName}</span>
          </p>
        )}

        {rewardText && (
          <label className="flex min-h-14 items-start gap-3 rounded-2xl bg-surface p-4 text-sm">
            <input
              type="checkbox"
              checked={redeemLoyalty === true}
              onChange={(event) => onRedeemLoyalty?.(event.target.checked)}
              className="mt-0.5 h-5 w-5 rounded border-border accent-[var(--primary)]"
            />
            <span>
              <span className="block font-semibold text-foreground">Redeem reward</span>
              <span className="block text-muted-foreground">{rewardText}. The discount is calculated when the order is created.</span>
            </span>
          </label>
        )}

        {blockedReason !== 'checking' && blockedCopy && (
          <Notice tone="danger">{blockedCopy}</Notice>
        )}
      </div>
    </Sheet>
  )
}
