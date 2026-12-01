'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { getOrderWithItems } from '@/server/queries/orders'
import { CUSTOMER_TIME_ZONE, formatMoney, formatPickupWindow } from '@/lib/ordering'
import { pickupCode } from '@/lib/pickup-code'
import { env } from '@/lib/env'
import { Button } from '@/components/ui/button'
import { StampCard } from '@/components/order/stamp-card'
import { OrderReadyScreen, showsReadyScreen } from '@/components/order/order-ready-screen'
import { PhosphorIcon } from '@/components/icons/phosphor'
import type { Order, OrderItem, OrderItemModifier, OrderStatus } from '@/types'

const trackerSteps = ['received', 'preparing', 'ready'] as const
type TrackerStep = (typeof trackerSteps)[number]

const statusLabels: Record<TrackerStep, string> = {
  received: 'Ordered',
  preparing: 'Preparing',
  ready: 'Ready',
}

function subscribeNotificationPermission() {
  return () => {}
}

function readNotificationPermission(): NotificationPermission | 'unsupported' {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
}

async function registerCustomerPush(orderId: string, accessToken: string | undefined, vapidPublicKey: string | null) {
  if (!vapidPublicKey || !accessToken) return
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return

  const registration = await navigator.serviceWorker.register('/order/sw.js', { scope: '/order/' })
  const existing = await registration.pushManager.getSubscription()
  const subscription = existing ?? await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: applicationServerKey(vapidPublicKey),
  })
  const json = subscription.toJSON()
  const headers = new Headers({ Accept: 'application/json', 'Content-Type': 'application/json' })
  headers.set('X-Order-Token', accessToken)
  await fetch(`${env.NEXT_PUBLIC_API_URL}/public/orders/${orderId}/push_devices?token=${encodeURIComponent(accessToken)}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      push_device: {
        platform: 'web',
        endpoint: subscription.endpoint,
        keys: {
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        },
      },
    }),
  })
}

function applicationServerKey(vapidPublicKey: string): ArrayBuffer {
  const padding = '='.repeat((4 - (vapidPublicKey.length % 4)) % 4)
  const base64 = (vapidPublicKey + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const buffer = new ArrayBuffer(raw.length)
  const output = new Uint8Array(buffer)
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index)
  }
  return buffer
}

export function OrderStatusClient({
  initialOrder,
  accessToken,
  vapidPublicKey = null,
  paymentReturn = false,
}: {
  initialOrder: Order & { items: (OrderItem & { modifiers: OrderItemModifier[] })[] }
  accessToken?: string
  vapidPublicKey?: string | null
  paymentReturn?: boolean
}) {
  const [order, setOrder] = useState(initialOrder)
  const [permissionOverride, setPermissionOverride] = useState<NotificationPermission | null>(null)
  const systemPermission = useSyncExternalStore(
    subscribeNotificationPermission,
    readNotificationPermission,
    () => 'default' as NotificationPermission
  )
  const notificationPermission = permissionOverride ?? systemPermission
  const previousStatusRef = useRef(order.status)

  useEffect(() => {
    if (
      notificationPermission === 'granted' &&
      previousStatusRef.current !== 'ready' &&
      order.status === 'ready'
    ) {
      new Notification('Your order is ready', {
        body: 'Come pick it up.',
      })
    }
    previousStatusRef.current = order.status
  }, [order.status, notificationPermission])

  useEffect(() => {
    if (order.status === 'picked_up' || order.status === 'cancelled') return

    const fetchOrder = async () => {
      const updated = await getOrderWithItems(order.id, accessToken)
      if (updated) setOrder(updated)
    }

    const interval = setInterval(() => void fetchOrder(), 5000)
    return () => clearInterval(interval)
  }, [order.id, order.status, accessToken])

  const requestNotification = async () => {
    if (!('Notification' in window)) return
    const permission = await Notification.requestPermission()
    setPermissionOverride(permission)
    if (permission !== 'granted') return
    try {
      await registerCustomerPush(order.id, accessToken, vapidPublicKey)
    } catch {
      // The page still updates live if push registration fails.
    }
  }

  const trackerStep = trackerSteps.find((step) => step === order.status) ?? null
  const shopName = order.shop?.name
  const timeZone = order.shop?.timezone || CUSTOMER_TIME_ZONE
  const windowLabel =
    order.pickup_window_starts_at && order.pickup_window_ends_at
      ? readyBetween(order.pickup_window_starts_at, order.pickup_window_ends_at, timeZone)
      : null
  const menuHref = order.shop?.slug ? `/${order.shop.slug}` : '/'
  const confirmingPayment = paymentReturn && order.status === 'pending_payment'

  if (showsReadyScreen(order.status)) return <OrderReadyScreen order={order} menuHref={menuHref} />

  return (
    <main className="min-h-screen bg-background">
      <div className="pb-tabs phone-col px-5 pt-1">
        <Link href={menuHref} className="-ml-1 inline-flex min-h-12 items-center gap-2 px-1 text-body-sm font-medium text-foreground">
          <PhosphorIcon name="arrow-left" className="h-[18px] w-[18px]" />
          Back to menu
        </Link>

        {shopName && (
          <p className="mt-3 flex items-center gap-2 text-body-sm font-semibold text-foreground">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pill text-on-pill">
              <PhosphorIcon name="storefront" className="h-4 w-4" />
            </span>
            {shopName}
          </p>
        )}
        <h1 className="mt-4 text-h1s text-foreground">
          {confirmingPayment ? 'Confirming your payment' : headline(order.status)}
        </h1>
        {confirmingPayment && (
          <p className="mt-2 text-body text-muted-foreground">It takes a few seconds. This page updates on its own.</p>
        )}
        {order.status === 'pending_payment' && !confirmingPayment && (
          <p className="mt-2 text-body text-muted-foreground">Complete the payment so the kitchen receives your order.</p>
        )}
        {order.status === 'cancelled' && (
          <>
            <p className="mt-2 text-body text-muted-foreground">This order was cancelled.</p>
            <div className="mt-4">
              <Button asChild variant="espresso" size="lg" className="w-full">
                <Link href={menuHref}>Order again</Link>
              </Button>
            </div>
          </>
        )}

        {order.status !== 'cancelled' && (
          <section className="mt-5 rounded-code bg-sky-tint p-6" data-testid="pickup-code-card">
            <p className="text-eyebrow text-muted-foreground">PICKUP CODE</p>
            <p
              className="mt-2 text-[64px] font-semibold leading-[64px] tabular-nums text-foreground"
              data-testid="pickup-code"
            >
              {pickupCode(order.id)}
            </p>
            <p className="mt-3 w-full max-w-none text-wrap text-[15px] leading-[22px] text-foreground">{payLine(order)}</p>
          </section>
        )}

        {trackerStep && (
          <section
            className="mt-3 rounded-card border border-border bg-surface-elevated p-5"
            data-testid="order-status-card"
          >
            <p className="text-h3 text-foreground">{statusLabels[trackerStep]}</p>
            {windowLabel && (
              <p className="mt-1 text-[15px] leading-5 text-muted-foreground">{windowLabel}</p>
            )}
            <StatusBar step={trackerStep} />
          </section>
        )}

        {order.loyalty && (
          <div className="mt-4">
            <StampCard loyalty={order.loyalty} />
            {order.loyalty_redeemed && (
              <p className="mt-2 text-sm text-muted-foreground">You redeemed your reward on this order.</p>
            )}
          </div>
        )}

        {order.status === 'pending_payment' && order.payment_status !== 'pay_at_counter' && !confirmingPayment && accessToken && (
          <Button asChild size="lg" className="mt-6 w-full">
            <Link href={`/checkout/${order.id}?token=${encodeURIComponent(accessToken)}`}>Complete payment</Link>
          </Button>
        )}

        {vapidPublicKey && order.payment_status !== 'pay_at_counter' && notificationPermission === 'default' && order.status !== 'cancelled' && order.status !== 'picked_up' && (
          <Button variant="outline" className="mt-3 w-full border-[1.5px]" onClick={() => void requestNotification()}>
            <span className="inline-flex items-center gap-2">
              <PhosphorIcon name="bell" className="h-[18px] w-[18px]" />
              Notify me when it&apos;s ready
            </span>
          </Button>
        )}

        <section className="mt-8">
          <h2 className="text-eyebrow text-on-pill">Your order</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {order.items.map((item) => (
              <li key={item.id} className="py-3.5">
                <p className="font-medium text-foreground">
                  {item.quantity} × {item.item_name_snapshot}
                </p>
                {item.modifiers && item.modifiers.length > 0 && (
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {item.modifiers.map((modifier) => modifier.option_name_snapshot).join(', ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 text-sm">
            {(order.discount_cents ?? 0) > 0 && (
              <div className="flex justify-between text-foreground">
                <span>Reward</span>
                <span className="tabular-nums">-{formatMoney(order.discount_cents ?? 0, order.currency, order.shop?.locale)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-muted-foreground">Total</span>
              <span className="text-xl font-medium tabular-nums text-foreground">{formatMoney(order.total_cents, order.currency, order.shop?.locale)}</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

function headline(status: OrderStatus) {
  switch (status) {
    case 'pending_payment':
      return 'Payment pending'
    case 'ready':
      return 'Your order is ready'
    case 'picked_up':
      return 'Order picked up'
    case 'cancelled':
      return 'Order cancelled'
    default:
      return 'Order received'
  }
}

function payLine(order: Order) {
  if (order.payment_status === 'pay_at_counter') {
    return `Say your code and pay ${formatMoney(order.total_cents, order.currency, order.shop?.locale)} at the counter.`
  }
  return 'Come to the counter and say your code.'
}

/** Same clock as formatPickupWindow, read as the ready window on this screen. */
function readyBetween(start: string, end: string, timeZone: string) {
  const range = formatPickupWindow(start, end, timeZone).replace(/^Pickup between\s+/, '')
  return `Ready between ${range}`
}

type SegmentState = 'done' | 'current' | 'next'

/** Three 6px segments, 4 apart. Done is text, current is sky, next is pill. Fills in 600ms. */
function StatusBar({ step }: { step: TrackerStep }) {
  const current = trackerSteps.indexOf(step)
  return (
    <div className="mt-4 grid grid-cols-3 gap-1" aria-hidden="true" data-testid="status-bar">
      {trackerSteps.map((name, index) => {
        const state: SegmentState = index < current ? 'done' : index === current ? 'current' : 'next'
        return (
          <span key={name} data-state={state} className="h-1.5 overflow-hidden rounded-full bg-pill">
            {state !== 'next' && (
              <span
                className={[
                  'status-fill block h-full w-full origin-left',
                  state === 'done' ? 'bg-foreground' : 'bg-sky',
                ].join(' ')}
              />
            )}
          </span>
        )
      })}
    </div>
  )
}
