'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/api/client'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { formatMoney } from '@/lib/ordering'
import { pickupCode } from '@/lib/pickup-code'
import type { Order, OrderItem } from '@/types'

type CardItem = OrderItem & { modifiers?: { option_name_snapshot: string; price_cents: number }[] }

/** The one big action per state. Received goes straight to ready: the API path is received -> preparing -> ready. */
export function primaryAction(order: Pick<Order, 'status' | 'allowed_transitions'>): {
  label: string
  steps: Order['status'][]
} | null {
  const transitions = order.allowed_transitions ?? []
  if (order.status === 'received' && transitions.includes('preparing')) {
    return { label: 'Marcar listo', steps: ['preparing', 'ready'] }
  }
  if (order.status === 'preparing' && transitions.includes('ready')) {
    return { label: 'Marcar listo', steps: ['ready'] }
  }
  if (order.status === 'ready' && transitions.includes('picked_up')) {
    return { label: 'Entregado', steps: ['picked_up'] }
  }
  return null
}

function useNow(interval = 1000) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    const kick = window.setTimeout(() => setNow(Date.now()), 0)
    const id = window.setInterval(() => setNow(Date.now()), interval)
    return () => {
      window.clearTimeout(kick)
      window.clearInterval(id)
    }
  }, [interval])
  return now
}

export function formatElapsed(createdAt: string, now: number) {
  if (!now) return '0:00'
  const diffMs = now - new Date(createdAt).getTime()
  if (diffMs < 0) return '0:00'
  const totalSeconds = Math.floor(diffMs / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes < 60) return `${minutes}:${seconds.toString().padStart(2, '0')}`
  const hours = Math.floor(minutes / 60)
  return `${hours} h ${(minutes % 60).toString().padStart(2, '0')}`
}

function orderedAt(createdAt: string, timezone?: string) {
  try {
    return new Date(createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: timezone })
  } catch {
    return new Date(createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  }
}

export function OrderCard({
  order,
  items,
  shopId,
  onUpdated,
}: {
  order: Order
  items: CardItem[]
  shopId: string
  onUpdated: (order: Order) => void
}) {
  const now = useNow()
  const elapsedMinutes = now ? Math.floor((now - new Date(order.created_at).getTime()) / 60000) : 0
  const action = primaryAction(order)
  const canCancel = (order.allowed_transitions ?? []).includes('cancelled')
  const [isPending, setIsPending] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const payAtCounter = order.payment_status === 'pay_at_counter'
  const isReady = order.status === 'ready'
  const money = (cents: number) => formatMoney(cents, order.currency ?? 'EUR', order.shop?.locale)

  const run = async (steps: Order['status'][]) => {
    setIsPending(true)
    setError(null)
    try {
      for (const status of steps) {
        const data = await api.patch<{ order: Order }>(`/shops/${shopId}/orders/${order.id}`, {
          order: { status },
        })
        onUpdated(data.order)
      }
    } catch {
      setError('No se pudo actualizar el pedido. Inténtalo de nuevo.')
    } finally {
      setIsPending(false)
      setConfirmCancel(false)
    }
  }

  const timeTone = isReady
    ? 'bg-success/10 text-success'
    : elapsedMinutes >= 10
      ? 'bg-danger/10 text-danger'
      : elapsedMinutes >= 5
        ? 'bg-warning/15 text-warning'
        : 'bg-background text-muted-foreground'

  return (
    <article
      data-testid="kds-order-card"
      aria-label={`Pedido ${pickupCode(order.id)} de ${order.customer_name || 'cliente'}`}
      className="flex min-w-0 flex-col overflow-hidden rounded-glass-panel"
      data-state={isReady ? 'ready' : undefined}
    >
      <div className="kds-card-head glass rounded-t-glass-panel">
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-glass-text-secondary">Código</p>
          <p
            data-testid="kds-pickup-code"
            className="font-sans text-[3.25rem] font-semibold leading-none tracking-[0.06em] text-glass-text tabular-nums md:text-6xl"
          >
            {pickupCode(order.id)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            data-testid="kds-elapsed"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-lg font-semibold tabular-nums ${timeTone}`}
          >
            <Icon name="clock" className="h-4 w-4" />
            {formatElapsed(order.created_at, now)}
          </span>
          <span className="text-sm text-glass-text-secondary">Pedido {orderedAt(order.created_at, order.shop?.timezone)}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-5 pb-4 pt-3">
        <p className="min-w-0 truncate text-2xl font-semibold text-glass-text">{order.customer_name || 'Cliente'}</p>
        {payAtCounter ? (
          <span
            data-testid="kds-payment-badge"
            className="inline-flex items-center gap-1.5 rounded-full bg-warning px-3 py-1 text-sm font-semibold text-warning-foreground"
          >
            <Icon name="credit-card" className="h-3.5 w-3.5" />
            Pagar en barra · {money(order.total_cents)}
          </span>
        ) : order.payment_status === 'succeeded' ? (
          <span
            data-testid="kds-payment-badge"
            className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-sm font-semibold text-success"
          >
            <Icon name="check" className="h-3.5 w-3.5" />
            Pagado
          </span>
        ) : null}
      </div>
      </div>

      <div className="bg-surface-elevated">
      <ul className="mx-5 mt-4 divide-y divide-border border-y border-border">
        {items.map((item) => (
          <li key={item.id} className="flex gap-3 py-3">
            <span className="min-w-9 self-start rounded-lg bg-background px-2 py-0.5 text-center text-xl font-semibold tabular-nums text-foreground">
              {item.quantity}×
            </span>
            <div className="min-w-0">
              <p className="text-xl font-semibold leading-tight text-glass-text">{item.item_name_snapshot}</p>
              {item.modifiers && item.modifiers.length > 0 && (
                <p className="mt-0.5 text-lg leading-snug text-glass-text-secondary">
                  {item.modifiers.map((m) => m.option_name_snapshot).join(' · ')}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {order.special_instructions && (
        <p className="mx-5 mt-3 flex gap-2 rounded-xl bg-background p-3 text-base text-foreground">
          <Icon name="message-circle" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          {order.special_instructions}
        </p>
      )}

      <div className="flex items-baseline justify-between px-5 pt-3">
        <span className="text-base text-glass-text-secondary">Total</span>
        <span className="text-xl font-semibold tabular-nums text-glass-text">{money(order.total_cents)}</span>
      </div>

      <div className="mt-auto flex flex-col gap-2 px-5 pb-5 pt-4">
        {action && (
          <Button
            variant="espresso"
            size="lg"
            className="h-16 w-full text-xl font-semibold touch-manipulation"
            loading={isPending}
            onClick={() => void run(action.steps)}
          >
            {action.label}
          </Button>
        )}
        {canCancel &&
          (confirmCancel ? (
            <div className="flex items-center justify-between gap-2 rounded-full bg-danger/10 py-1 pl-4 pr-1">
              <span className="text-sm font-semibold text-danger">¿Cancelar este pedido?</span>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" disabled={isPending} onClick={() => setConfirmCancel(false)}>
                  No
                </Button>
                <Button variant="danger" size="sm" disabled={isPending} onClick={() => void run(['cancelled'])}>
                  Sí, cancelar
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="min-h-11 self-center px-4 text-sm font-medium text-glass-text-secondary underline-offset-4 hover:text-danger hover:underline touch-manipulation"
              disabled={isPending}
              onClick={() => setConfirmCancel(true)}
            >
              Cancelar pedido
            </button>
          ))}
        {error && <p role="alert" className="text-center text-sm font-semibold text-danger">{error}</p>}
      </div>
      </div>
    </article>
  )
}
