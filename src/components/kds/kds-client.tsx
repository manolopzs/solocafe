'use client'

import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api/client'
import { toggleItem86 } from '@/server/actions/menu'
import { OrderCard } from './order-card'
import { KdsAlerts } from './kds-alerts'
import { KdsSync, type KdsAlert, type KdsSyncPolicy } from './kds-sync'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Sheet } from '@/components/ui/sheet'
import type { Order, OrderItem, OrderItemModifier, MenuItem, MenuCategory } from '@/types'

export interface OrderWithItems extends Order {
  items: (OrderItem & { modifiers: OrderItemModifier[] })[]
}

type KdsTab = 'pending' | 'ready'

const tabs: { id: KdsTab; label: string; statuses: OrderWithItems['status'][]; empty: string }[] = [
  { id: 'pending', label: 'Pendientes', statuses: ['received', 'preparing'], empty: 'No hay pedidos pendientes.' },
  { id: 'ready', label: 'Listos', statuses: ['ready'], empty: 'Ningún pedido esperando a ser recogido.' },
]

/** Oldest first: the order that has waited longest is the next one to make or hand over. */
export function ordersForTab(orders: OrderWithItems[], tab: KdsTab) {
  const statuses = tabs.find((t) => t.id === tab)?.statuses ?? []
  return orders
    .filter((order) => statuses.includes(order.status))
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
}

const openStatuses = new Set(['received', 'preparing', 'ready'])

function formatTime(date: Date | null) {
  if (!date) return '--:--'
  return date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
}

export function KdsClient({
  shopId,
  initialOrders,
  initialMenuItems,
  initialCategories = [],
  autoPoll = true,
  shopName,
  initialSync = null,
}: {
  shopId: string
  initialOrders: Order[]
  initialMenuItems: MenuItem[]
  initialCategories?: MenuCategory[]
  autoPoll?: boolean
  shopName?: string
  initialSync?: KdsSyncPolicy | null
}) {
  const [orders, setOrders] = useState<OrderWithItems[]>(initialOrders as OrderWithItems[])
  const [menuItems, setMenuItems] = useState<MenuItem[]>(initialMenuItems)
  const [categories, setCategories] = useState<MenuCategory[]>(initialCategories)
  const [menuPanelOpen, setMenuPanelOpen] = useState(false)
  const [pending86, setPending86] = useState<Set<string>>(new Set())
  const [alertsEnabled, setAlertsEnabled] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [tab, setTab] = useState<KdsTab>('pending')
  const [link, setLink] = useState<'online' | 'offline' | 'retrying'>('online')
  const [retryInMs, setRetryInMs] = useState<number | null>(null)
  const alertsRef = useRef(false)
  const syncRef = useRef<KdsSyncPolicy | null>(initialSync)

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', handleChange)
    return () => document.removeEventListener('fullscreenchange', handleChange)
  }, [])

  useEffect(() => {
    const id = window.setTimeout(() => setLastUpdated(new Date()), 0)
    return () => window.clearTimeout(id)
  }, [])

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // ignore fullscreen errors
    }
  }

  useEffect(() => {
    if (!menuPanelOpen) return
    if (categories.length > 0) return

    api.get<{ categories: MenuCategory[] }>(`/shops/${shopId}/menu_categories`)
      .then((data) => setCategories(data.categories ?? []))
      .catch(() => {})
  }, [menuPanelOpen, categories.length, shopId])

  const handleToggle86 = async (id: string, current: boolean) => {
    const next = !current
    setMenuItems((prev) => prev.map((item) => (item.id === id ? { ...item, is_86ed: next } : item)))
    setPending86((prev) => new Set(prev).add(id))
    try {
      await toggleItem86(shopId, id, next)
    } catch {
      setMenuItems((prev) => prev.map((item) => (item.id === id ? { ...item, is_86ed: current } : item)))
    } finally {
      setPending86((prev) => {
        const nextSet = new Set(prev)
        nextSet.delete(id)
        return nextSet
      })
    }
  }

  const groupedMenu = (() => {
    const byCategory = new Map<string | null, MenuItem[]>()
    for (const item of menuItems) {
      const key = item.category_id
      const list = byCategory.get(key) ?? []
      list.push(item)
      byCategory.set(key, list)
    }

    const ordered: { key: string | null; name: string; items: MenuItem[] }[] = []
    for (const category of [...categories].sort((a, b) => a.sort_order - b.sort_order)) {
      const items = byCategory.get(category.id)
      if (items) ordered.push({ key: category.id, name: category.name, items })
    }
    const uncategorized = byCategory.get(null)
    if (uncategorized) ordered.push({ key: null, name: 'Otros', items: uncategorized })

    for (const [key, items] of byCategory) {
      if (key !== null && !ordered.some((g) => g.key === key)) {
        ordered.push({ key, name: 'Categoria', items })
      }
    }

    return ordered
  })()

  useEffect(() => {
    const goOffline = () => setLink('offline')
    const goOnline = () => setLink((current) => (current === 'offline' ? 'online' : current))
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    const id = window.setTimeout(() => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) setLink('offline')
    }, 0)
    return () => {
      window.clearTimeout(id)
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  useEffect(() => {
    if (!autoPoll) return
    let cancelled = false
    let attempt = 0
    let timer = 0
    let cursor = initialSync?.server_time ?? null
    let primed = cursor !== null

    const schedule = (delay: number) => {
      timer = window.setTimeout(() => {
        void tick()
      }, delay)
    }

    const tick = async () => {
      if (cancelled) return
      const delays = syncRef.current?.retry_delays_ms ?? KdsSync.fallbackDelaysMs
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setLink('offline')
        const delay = KdsSync.delayMs(attempt, delays)
        setRetryInMs(delay)
        attempt += 1
        schedule(delay)
        return
      }

      try {
        const query = new URLSearchParams({ view: 'kitchen' })
        if (cursor) query.set('since', cursor)
        const data = await api.get<{
          orders: OrderWithItems[]
          sync: KdsSyncPolicy
          alerts: KdsAlert[]
        }>(`/shops/${shopId}/orders?${query.toString()}`)
        if (cancelled) return
        syncRef.current = data.sync
        setOrders(data.orders ?? [])
        setLastUpdated(new Date())
        setLink('online')
        setRetryInMs(null)
        attempt = 0
        if (primed && alertsRef.current && (data.alerts?.length ?? 0) > 0) {
          KdsAlerts.play()
          KdsAlerts.notify(data.alerts.length)
        }
        primed = true
        cursor = data.sync.server_time
        schedule(data.sync.poll_interval_ms || KdsSync.fallbackPollMs)
      } catch {
        if (cancelled) return
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false
        setLink(offline ? 'offline' : 'retrying')
        const delay = KdsSync.delayMs(attempt, delays)
        setRetryInMs(delay)
        attempt += 1
        schedule(delay)
      }
    }

    schedule(syncRef.current?.poll_interval_ms ?? KdsSync.fallbackPollMs)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [shopId, autoPoll, initialSync?.server_time])

  const toggleAlerts = async () => {
    const next = !alertsRef.current
    alertsRef.current = next
    setAlertsEnabled(next)
    if (!next) return
    await KdsAlerts.enable()
    try {
      await KdsAlerts.register(shopId, syncRef.current?.vapid_public_key ?? null)
    } catch {
      // Sound and the on-screen notice still work if the device could not be stored.
    }
  }

  const applyOrderUpdate = (updated: Order) => {
    setOrders((prev) => {
      if (!openStatuses.has(updated.status)) {
        return prev.filter((order) => order.id !== updated.id)
      }
      const withItems = updated as OrderWithItems
      if (!prev.some((order) => order.id === updated.id)) return [withItems, ...prev]
      return prev.map((order) => (order.id === updated.id ? { ...order, ...withItems, items: withItems.items ?? order.items } : order))
    })
  }

  const visible = ordersForTab(orders, tab)
  const activeTab = tabs.find((t) => t.id === tab) ?? tabs[0]
  const liveLabel = link === 'online' ? `En directo · ${formatTime(lastUpdated)}` : link === 'offline' ? 'Sin conexión' : 'Reconectando'

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <header className="glass glass-flat flex flex-wrap items-center justify-between gap-3 rounded-glass-panel px-4 py-3">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-glass-text">Cocina</h1>
          {shopName && <p className="truncate text-sm text-glass-text-secondary">{shopName}</p>}
        </div>
        <div className="flex items-center gap-2">
          <span
            data-testid="kds-live"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-surface px-3 text-sm font-medium text-foreground"
          >
            <span
              className={`h-2 w-2 rounded-full ${link === 'online' ? 'bg-success' : 'bg-danger'}`}
              aria-hidden="true"
            />
            {liveLabel}
          </span>
          <Button variant="outline" size="icon" aria-label="Menú rápido" onClick={() => setMenuPanelOpen(true)}>
            <Icon name="menu" className="h-5 w-5" />
          </Button>
          <Button
            variant={alertsEnabled ? 'espresso' : 'outline'}
            size="icon"
            aria-label={alertsEnabled ? 'Avisos activos' : 'Avisos apagados'}
            aria-pressed={alertsEnabled}
            onClick={() => void toggleAlerts()}
          >
            <Icon name={alertsEnabled ? 'volume-2' : 'volume-x'} className="h-5 w-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            onClick={toggleFullscreen}
          >
            <Icon name={isFullscreen ? 'minimize-2' : 'maximize-2'} className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {link !== 'online' && (
        <div
          role="status"
          data-testid="kds-connection"
          className="rounded-2xl bg-danger/10 px-4 py-3 text-base font-semibold text-danger"
        >
          {link === 'offline'
            ? 'Sin conexión. Los pedidos en pantalla siguen visibles.'
            : `Sin respuesta del servidor. Siguiente intento en ${Math.max(1, Math.ceil((retryInMs ?? 1000) / 1000))} s.`}
        </div>
      )}

      <div role="tablist" aria-label="Estado de los pedidos" className="glass grid grid-cols-2 gap-1 rounded-glass-bar p-1">
        {tabs.map((t) => {
          const count = ordersForTab(orders, t.id).length
          const selected = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTab(t.id)}
              className={[
                'flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-full px-3 text-base font-semibold transition-colors touch-manipulation',
                selected ? 'bg-foreground text-background shadow-sm' : 'text-glass-text hover:bg-background',
              ].join(' ')}
            >
              <span className="truncate">{t.label}</span>
              <span
                className={[
                  'inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm tabular-nums',
                  selected ? 'bg-background/20 text-background' : 'bg-background text-glass-text',
                ].join(' ')}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-border px-6 py-16 text-center">
          <Icon name="utensils" className="h-10 w-10 text-muted-foreground" />
          <p className="mt-4 text-xl font-semibold text-foreground">{activeTab.empty}</p>
          <p className="mt-1 text-base text-muted-foreground">Los pedidos nuevos aparecen aquí solos.</p>
        </div>
      ) : (
        <>
          <p className="-mb-1 text-sm text-muted-foreground">Los más antiguos primero</p>
          <div className="kds-board grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(320px,1fr))]">
            {visible.map((order) => (
              <OrderCard key={order.id} order={order} items={order.items} shopId={shopId} onUpdated={applyOrderUpdate} />
            ))}
          </div>
        </>
      )}

      <Sheet
        open={menuPanelOpen}
        onClose={() => setMenuPanelOpen(false)}
        title="Menú rápido"
        position="right"
      >
        <div className="space-y-6">
          {groupedMenu.length === 0 ? (
            <p className="text-center text-muted-foreground">No hay productos configurados.</p>
          ) : (
            groupedMenu.map((group) => (
              <div key={group.key ?? 'uncategorized'}>
                <h3 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                  {group.name}
                </h3>
                <ul className="mt-3 space-y-2">
                  {group.items
                    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
                    .map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-foreground">{item.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.is_86ed ? 'Agotado' : 'Disponible'}
                          </p>
                        </div>
                        <Button
                          variant={item.is_86ed ? 'destructive' : 'outline'}
                          size="sm"
                          disabled={pending86.has(item.id)}
                          onClick={() => handleToggle86(item.id, item.is_86ed)}
                        >
                          {item.is_86ed ? 'Agotado' : 'Activo'}
                        </Button>
                      </li>
                    ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </Sheet>
    </div>
  )
}
