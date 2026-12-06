'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { LocateFixed } from 'lucide-react'
import { PhosphorIcon } from '@/components/icons/phosphor'
import { Skeleton } from '@/components/ui/skeleton'
import { distanceKm, type Coordinates } from '@/lib/distance'
import { getPlaces, type PublicPlace } from '@/server/queries/places'
import { ListedCard, PartnerCard } from './discover-card'
import { DiscoverMap, MADRID_CENTER, type DiscoverSelection } from './discover-map'
import type { DirectoryShop } from './shop-directory'

type Filter = 'all' | 'order-ahead'
type SheetMode = 'peek' | 'mid' | 'full'

export function Discover({
  shops,
  shopsError = false,
  origin,
  initialShopSlug,
}: {
  shops: DirectoryShop[]
  shopsError?: boolean
  origin?: Coordinates
  initialShopSlug?: string
}) {
  const router = useRouter()
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState<DiscoverSelection | null>(() =>
    initialShopSlug && shops.some((shop) => shop.slug === initialShopSlug) ? { type: 'partner', slug: initialShopSlug } : null,
  )
  const [defaultDismissed, setDefaultDismissed] = useState(false)
  const [sheetMode, setSheetMode] = useState<SheetMode>('peek')
  const [sheetHeight, setSheetHeight] = useState(0)
  const [dragOffset, setDragOffset] = useState(0)
  const [places, setPlaces] = useState<PublicPlace[]>([])
  const [placesError, setPlacesError] = useState(false)
  const [placesLoading, setPlacesLoading] = useState(true)
  const [placesRetry, setPlacesRetry] = useState(0)
  const [mapError, setMapError] = useState(false)
  const [mapRetry, setMapRetry] = useState(0)
  const [resetKey, setResetKey] = useState(0)
  const [locationCaption, setLocationCaption] = useState(false)
  const [placesCaption, setPlacesCaption] = useState(false)
  const sheetRef = useRef<HTMLElement>(null)
  const dragStart = useRef<number | null>(null)
  const suppressHandleClick = useRef(false)
  const fullError = mapError || (placesError && (shopsError || shops.length === 0))
  const visiblePlaces = useMemo(() => (filter === 'all' ? places : []), [filter, places])

  useEffect(() => {
    let active = true
    void getPlaces().then((result) => {
      if (!active) return
      setPlaces(result.places)
      setPlacesError(result.error === true)
      setPlacesLoading(false)
      setPlacesCaption(result.error === true && shops.length > 0)
    })
    return () => {
      active = false
    }
  }, [placesRetry, shops.length])

  useEffect(() => {
    if (!placesCaption) return
    const timer = window.setTimeout(() => setPlacesCaption(false), 2000)
    return () => window.clearTimeout(timer)
  }, [placesCaption])

  useEffect(() => {
    if (!locationCaption) return
    const timer = window.setTimeout(() => setLocationCaption(false), 2000)
    return () => window.clearTimeout(timer)
  }, [locationCaption])

  useEffect(() => {
    const sheet = sheetRef.current
    if (!sheet || fullError) return
    const measure = () => setSheetHeight(sheet.offsetHeight)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(sheet)
    return () => observer.disconnect()
  })

  const selectedPartner = selected?.type === 'partner' ? shops.find((shop) => shop.slug === selected.slug) : undefined
  const selectedPlace = selected?.type === 'place' ? places.find((place) => place.id === selected.id) : undefined
  const defaultPartner = !selected && !defaultDismissed && shops.length === 1 ? shops[0] : undefined
  const cardPartner = selectedPartner ?? defaultPartner
  const mapSelection = selected ?? (defaultPartner ? { type: 'partner' as const, slug: defaultPartner.slug } : null)
  const sortedPlaces = useMemo(() => {
    return [...visiblePlaces].sort((a, b) => {
      if (origin) return distanceKm(origin, a) - distanceKm(origin, b) || a.name.localeCompare(b.name)
      return a.name.localeCompare(b.name)
    })
  }, [visiblePlaces, origin])

  const select = useCallback((selection: DiscoverSelection) => {
    setSelected(selection)
    setDefaultDismissed(false)
    setSheetMode('peek')
  }, [])

  const deselect = useCallback(() => {
    setSelected(null)
    setDefaultDismissed(true)
    setSheetMode('peek')
  }, [])

  const handleMapError = useCallback(() => setMapError(true), [])

  const retry = () => {
    setMapError(false)
    setMapRetry((value) => value + 1)
    setPlacesLoading(true)
    setPlacesError(false)
    setPlacesCaption(false)
    setPlacesRetry((value) => value + 1)
    router.refresh()
  }

  const locate = () => {
    setLocationCaption(false)
    if (!navigator.geolocation) {
      deniedLocation()
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const params = new URLSearchParams(window.location.search)
        params.set('lat', position.coords.latitude.toFixed(6))
        params.set('lng', position.coords.longitude.toFixed(6))
        router.replace(`/explore?${params.toString()}`, { scroll: false })
      },
      deniedLocation,
      { enableHighAccuracy: false, maximumAge: 300_000, timeout: 8_000 },
    )
  }

  function deniedLocation() {
    setResetKey((value) => value + 1)
    setLocationCaption(true)
  }

  const expandSheet = () => {
    if (selected) {
      setSelected(null)
      setDefaultDismissed(true)
    }
    setSheetMode((mode) => (mode === 'peek' ? 'mid' : 'full'))
  }

  const moveSheet = (direction: 1 | -1) => {
    if (direction === 1) expandSheet()
    else if (sheetMode !== 'peek') setSheetMode((mode) => (mode === 'full' ? 'mid' : 'peek'))
    else if (selected || defaultPartner) deselect()
  }

  const controlsBottom = (fullError ? 0 : sheetHeight) + 10
  const showSkeleton = !fullError && !shopsError && shops.length === 0 && placesLoading

  return (
    <main className="fixed inset-0 overflow-hidden bg-background">
      <DiscoverMap
        key={mapRetry}
        shops={shops}
        places={visiblePlaces}
        filter={filter}
        selected={mapSelection}
        origin={origin}
        resetKey={resetKey}
        sheetHeight={sheetHeight}
        onSelect={select}
        onError={handleMapError}
      />

      <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top,0px)+8px)] z-20">
        <div className="phone-col pointer-events-auto flex gap-2 px-5">
          <FilterChip label="All" selected={filter === 'all'} onClick={() => setFilter('all')} />
          <FilterChip
            label="Order ahead"
            selected={filter === 'order-ahead'}
            onClick={() => {
              setFilter('order-ahead')
              if (selected?.type === 'place') setSelected(null)
            }}
          />
        </div>
      </div>

      {fullError && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background px-5 pb-[var(--tabbar-h)]">
          <div className="w-full max-w-sm text-center">
            <PhosphorIcon name="map-pin" className="mx-auto h-11 w-11 text-muted-foreground" />
            <h1 className="mt-4 text-h3 text-foreground">{"Couldn't load the map."}</h1>
            <p className="mt-2 text-body-sm text-muted-foreground">Check your connection and try again.</p>
            <button type="button" onClick={retry} className="mt-5 h-12 w-full rounded-full bg-foreground text-button text-background">
              Try again
            </button>
          </div>
        </div>
      )}

      <div
        className="pointer-events-none absolute inset-x-0 z-20"
        style={{ bottom: `calc(var(--tabbar-h) + var(--safe-bottom) + ${controlsBottom}px)` }}
      >
        <div className="phone-col relative h-11">
          <p className="absolute bottom-0 left-3 rounded-md bg-background/70 px-1.5 py-0.5 text-[10px] font-medium leading-[14px] text-muted-foreground">
            © OpenStreetMap contributors
          </p>
          <button
            type="button"
            aria-label="Recentre map"
            onClick={locate}
            className="pointer-events-auto absolute bottom-0 right-5 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-elevated text-foreground shadow-card"
          >
            <LocateFixed className="h-5 w-5" aria-hidden="true" />
          </button>
          {(locationCaption || placesCaption) && (
            <p role="status" className="absolute bottom-14 right-5 rounded-md bg-background/90 px-3 py-2 text-caption text-foreground shadow-card">
              {locationCaption ? 'Using central Madrid' : "Couldn't load other cafés"}
            </p>
          )}
        </div>
      </div>

      {!fullError && (
        <section
          ref={sheetRef}
          aria-label="Cafés in Madrid"
          className={`phone-col fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--safe-bottom))] z-20 flex flex-col rounded-t-[28px] bg-surface-elevated px-5 pb-4 ${dragOffset ? '' : 'transition-[height,transform] duration-200 ease-out motion-reduce:transition-none'}`}
          style={{
            height: sheetMode === 'peek' ? 'auto' : sheetMode === 'mid' ? '55dvh' : 'calc(100dvh - env(safe-area-inset-top,0px) - var(--tabbar-h) - var(--safe-bottom))',
            transform: dragOffset ? `translateY(${Math.max(-120, Math.min(120, dragOffset))}px)` : undefined,
            boxShadow: '0 -8px 32px -16px rgb(61 43 31 / 0.28)',
          }}
        >
          <button
            type="button"
            aria-label="Cafés in Madrid"
            aria-expanded={sheetMode !== 'peek'}
            className="mx-auto flex h-11 w-full shrink-0 cursor-grab touch-none items-start justify-center pt-2 active:cursor-grabbing"
            onPointerDown={(event) => {
              dragStart.current = event.clientY
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => {
              if (dragStart.current != null) setDragOffset(event.clientY - dragStart.current)
            }}
            onPointerUp={(event) => {
              if (dragStart.current == null) return
              const delta = event.clientY - dragStart.current
              dragStart.current = null
              setDragOffset(0)
              if (Math.abs(delta) > 40) {
                suppressHandleClick.current = true
                moveSheet(delta < 0 ? 1 : -1)
              }
            }}
            onPointerCancel={() => {
              dragStart.current = null
              setDragOffset(0)
            }}
            onClick={() => {
              if (suppressHandleClick.current) {
                suppressHandleClick.current = false
                return
              }
              if (sheetMode === 'full') setSheetMode('peek')
              else expandSheet()
            }}
          >
            <span className="h-1 w-8 rounded bg-[#d9cbbd]" />
          </button>

          {shopsError ? (
            <div>
              <p className="text-body text-foreground">{"Couldn't load shops you can order from."}</p>
              <button type="button" onClick={retry} className="mt-4 h-12 w-full rounded-full bg-foreground text-button text-background">
                Try again
              </button>
            </div>
          ) : sheetMode === 'peek' && cardPartner ? (
            <PartnerCard shop={cardPartner} origin={origin} />
          ) : sheetMode === 'peek' && selectedPlace ? (
            <ListedCard place={selectedPlace} origin={origin} />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <h2 className="shrink-0 text-h3 text-foreground">Cafés in Madrid</h2>
              {showSkeleton ? (
                <div className="mt-3 space-y-2" data-testid="discover-loading">
                  <Skeleton className="h-16 w-full motion-reduce:animate-none" />
                  <Skeleton className="h-16 w-full motion-reduce:animate-none" />
                </div>
              ) : (
                <ul className={`mt-2 divide-y divide-border ${sheetMode === 'peek' ? '' : 'min-h-0 flex-1 overflow-y-auto'}`}>
                  {(sheetMode === 'peek' ? shops.slice(0, 2) : shops).map((shop) => (
                    <li key={shop.slug}>
                      <button type="button" onClick={() => select({ type: 'partner', slug: shop.slug })} className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left">
                        <span className="min-w-0">
                          <span className="block truncate text-body font-semibold text-foreground">{shop.name}</span>
                          {shop.address && <span className="block truncate text-body-sm text-muted-foreground">{shop.address}</span>}
                        </span>
                        <span className="shrink-0 rounded-full bg-pill px-3 py-1 text-[13px] font-semibold text-on-pill">Pickup</span>
                      </button>
                    </li>
                  ))}
                  {(sheetMode === 'peek' ? sortedPlaces.slice(0, Math.max(0, 2 - Math.min(shops.length, 2))) : sortedPlaces).map((place) => (
                    <li key={place.id}>
                      <button type="button" onClick={() => select({ type: 'place', id: place.id })} className="min-h-14 w-full py-3 text-left">
                        <span className="block truncate text-body font-semibold text-foreground">{place.name}</span>
                        {place.address && <span className="block truncate text-body-sm text-muted-foreground">{place.address}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}
    </main>
  )
}

function FilterChip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className="-my-1 flex h-11 items-center px-0">
      <span
        className={`inline-flex h-9 items-center rounded-full px-4 text-body-sm font-semibold ${selected ? 'bg-foreground text-background' : 'border border-border bg-surface-elevated text-foreground shadow-card'}`}
      >
        {label}
      </span>
    </button>
  )
}

export { MADRID_CENTER }
