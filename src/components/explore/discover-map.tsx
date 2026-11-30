'use client'

import { useEffect, useRef, useState } from 'react'
import type { FeatureCollection, Point } from 'geojson'
import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent, Marker as MapLibreMarker } from 'maplibre-gl'
import { hasCoordinates, type Coordinates } from '@/lib/distance'
import { hoursConfigured } from '@/lib/ordering'
import type { PublicPlace } from '@/server/queries/places'
import type { DirectoryShop } from './shop-directory'
import 'maplibre-gl/dist/maplibre-gl.css'

export const MADRID_CENTER: Coordinates = { lat: 40.4168, lng: -3.7038 }

export type DiscoverSelection =
  | { type: 'partner'; slug: string }
  | { type: 'place'; id: string }

interface DiscoverMapProps {
  shops: DirectoryShop[]
  places: PublicPlace[]
  filter: 'all' | 'order-ahead'
  selected: DiscoverSelection | null
  origin?: Coordinates
  resetKey: number
  sheetHeight: number
  onSelect: (selection: DiscoverSelection) => void
  onError: () => void
}

export function DiscoverMap({
  shops,
  places,
  filter,
  selected,
  origin,
  resetKey,
  sheetHeight,
  onSelect,
  onError,
}: DiscoverMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<MapLibreMarker[]>([])
  const initialShopsRef = useRef(shops)
  const onSelectRef = useRef(onSelect)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    let active = true
    let map: MapLibreMap | null = null

    import('maplibre-gl')
      .then((maplibre) => {
        if (!active || !containerRef.current) return
        const initialShops = initialShopsRef.current
        const singleShop = initialShops.length === 1 && hasCoordinates(initialShops[0]) ? initialShops[0] : null
        map = new maplibre.Map({
          container: containerRef.current,
          style: 'https://tiles.openfreemap.org/styles/positron',
          center: singleShop ? [singleShop.lng, singleShop.lat] : [MADRID_CENTER.lng, MADRID_CENTER.lat],
          zoom: singleShop ? 15 : 13,
          attributionControl: false,
          maplibreLogo: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        })
        mapRef.current = map
        map.on('error', () => {
          if (active) onError()
        })
        map.on('load', () => {
          if (!active || !map) return
          matchMapPalette(map)
          addMapSources(map)
          map.on('click', 'discover-cluster-hit', onClusterClick)
          map.on('click', 'discover-place-hit', onPlaceClick)
          setReady(true)
        })
      })
      .catch(() => {
        if (active) onError()
      })

    function onPlaceClick(event: MapMouseEvent) {
      const feature = map?.queryRenderedFeatures(event.point, { layers: ['discover-place-hit'] })[0]
      const id = feature?.properties?.id
      if (typeof id === 'string') onSelectRef.current({ type: 'place', id })
    }

    function onClusterClick(event: MapMouseEvent) {
      const feature = map?.queryRenderedFeatures(event.point, { layers: ['discover-cluster-hit'] })[0]
      const clusterId = feature?.properties?.cluster_id
      const source = map?.getSource('discover-places') as GeoJSONSource | undefined
      if (!feature || typeof clusterId !== 'number' || !source || !map) return
      void source.getClusterExpansionZoom(clusterId).then((zoom) => {
        if (!map || !feature.geometry || feature.geometry.type !== 'Point') return
        map.easeTo({ center: feature.geometry.coordinates as [number, number], zoom })
      })
    }

    return () => {
      active = false
      setReady(false)
      markersRef.current.forEach((marker) => marker.remove())
      markersRef.current = []
      map?.remove()
      mapRef.current = null
    }
  }, [onError])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const source = map.getSource('discover-places') as GeoJSONSource | undefined
    if (!source) return
    source.setData(placeFeatures(filter === 'all' ? places : []))
    const selectedId = selected?.type === 'place' ? selected.id : ''
    map.setFilter('discover-place-ring-outer', ['==', ['get', 'id'], selectedId])
    map.setFilter('discover-place-ring-inner', ['==', ['get', 'id'], selectedId])
    map.setPaintProperty('discover-place', 'circle-radius', ['case', ['==', ['get', 'id'], selectedId], 13, 11])
    map.setPaintProperty('discover-place', 'circle-stroke-color', ['case', ['==', ['get', 'id'], selectedId], '#241d1a', '#9a7a4e'])
  }, [places, filter, selected, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current = []

    void import('maplibre-gl').then((maplibre) => {
      if (mapRef.current !== map) return
      shops.filter(hasCoordinates).forEach((shop) => {
        const selectedPartner = selected?.type === 'partner' && selected.slug === shop.slug
        const element = partnerMarker(shop, selectedPartner, () => onSelectRef.current({ type: 'partner', slug: shop.slug }))
        const marker = new maplibre.Marker({ element, anchor: 'bottom' }).setLngLat([shop.lng, shop.lat]).addTo(map)
        markersRef.current.push(marker)
      })
    })

    return () => {
      markersRef.current.forEach((marker) => marker.remove())
      markersRef.current = []
    }
  }, [shops, selected, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    map.setPadding({ top: 64, right: 0, bottom: sheetHeight + 72, left: 0 })
  }, [sheetHeight, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const source = map.getSource('discover-location') as GeoJSONSource | undefined
    source?.setData(pointFeature(origin))
    if (origin) moveCamera(map, origin)
  }, [origin, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || origin) return
    if (selected?.type === 'partner') {
      const shop = shops.find((item) => item.slug === selected.slug)
      if (shop && hasCoordinates(shop)) moveCamera(map, shop, 15)
    } else if (selected?.type === 'place') {
      const place = places.find((item) => item.id === selected.id)
      if (place) moveCamera(map, place)
    }
  }, [selected, shops, places, origin, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || resetKey === 0) return
    moveCamera(map, MADRID_CENTER, 13)
  }, [resetKey, ready])

  return (
    <div className="absolute inset-0 bg-background" data-testid="discover-map" aria-label="Cafés in Madrid">
      <div ref={containerRef} className="h-full w-full" />
    </div>
  )
}

function pointFeature(coordinates?: Coordinates): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: coordinates
      ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [coordinates.lng, coordinates.lat] }, properties: {} }]
      : [],
  }
}

function placeFeatures(places: PublicPlace[]): FeatureCollection<Point, { id: string; name: string }> {
  return {
    type: 'FeatureCollection',
    features: places.filter((place) => place.name.trim()).map((place) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [place.lng, place.lat] },
      properties: { id: place.id, name: place.name },
    })),
  }
}

function moveCamera(map: MapLibreMap, center: Coordinates, zoom?: number) {
  const options = { center: [center.lng, center.lat] as [number, number], ...(zoom == null ? {} : { zoom }) }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) map.jumpTo(options)
  else map.easeTo({ ...options, duration: 200 })
}

function partnerMarker(shop: DirectoryShop, selected: boolean, onSelect: () => void) {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', shop.name)
  button.dataset.partnerSlug = shop.slug
  button.className = 'flex h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0'

  const disc = document.createElement('span')
  disc.style.width = selected ? '36px' : '32px'
  disc.style.height = selected ? '36px' : '32px'
  disc.style.borderRadius = '999px'
  disc.style.background = 'var(--cta)'
  disc.style.color = 'var(--cta-foreground)'
  disc.style.display = 'flex'
  disc.style.alignItems = 'center'
  disc.style.justifyContent = 'center'
  disc.style.position = 'relative'
  disc.style.boxShadow = selected
    ? '0 0 0 3px #fdf7f2, 0 0 0 5px #3d6a87, 0 8px 16px rgb(61 43 31 / 0.22)'
    : '0 4px 12px rgb(61 106 135 / 0.40)'
  disc.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8z"/><path d="M6 2v2M10 2v2M14 2v2"/></svg>'

  if (hoursConfigured(shop)) {
    const dot = document.createElement('span')
    dot.style.position = 'absolute'
    dot.style.right = '-1px'
    dot.style.bottom = '-1px'
    dot.style.width = '8px'
    dot.style.height = '8px'
    dot.style.borderRadius = '999px'
    dot.style.border = '2px solid var(--background)'
    dot.style.background = shop.open_now ? 'var(--success)' : 'var(--muted-foreground)'
    disc.appendChild(dot)
  }

  button.appendChild(disc)
  button.addEventListener('click', onSelect)
  return button
}

function addMapSources(map: MapLibreMap) {
  map.addSource('discover-location', { type: 'geojson', data: pointFeature() })
  map.addLayer({
    id: 'discover-location',
    type: 'circle',
    source: 'discover-location',
    paint: { 'circle-radius': 24, 'circle-color': '#bcd5e3', 'circle-opacity': 0.3 },
  })
  map.addSource('discover-places', {
    type: 'geojson',
    data: placeFeatures([]),
    cluster: true,
    clusterMinPoints: 12,
  })
  map.addLayer({ id: 'discover-cluster', type: 'circle', source: 'discover-places', filter: ['has', 'point_count'], paint: { 'circle-radius': 16, 'circle-color': '#fffdfb', 'circle-stroke-width': 1, 'circle-stroke-color': '#eee1d5' } })
  map.addLayer({ id: 'discover-cluster-count', type: 'symbol', source: 'discover-places', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 13, 'text-font': ['Noto Sans Bold'] }, paint: { 'text-color': '#241d1a' } })
  map.addLayer({ id: 'discover-cluster-hit', type: 'circle', source: 'discover-places', filter: ['has', 'point_count'], paint: { 'circle-radius': 22, 'circle-opacity': 0 } })
  map.addLayer({ id: 'discover-place-ring-outer', type: 'circle', source: 'discover-places', filter: ['==', ['get', 'id'], ''], paint: { 'circle-radius': 18, 'circle-color': '#241d1a' } })
  map.addLayer({ id: 'discover-place-ring-inner', type: 'circle', source: 'discover-places', filter: ['==', ['get', 'id'], ''], paint: { 'circle-radius': 15, 'circle-color': '#fdf7f2' } })
  map.addLayer({ id: 'discover-place', type: 'circle', source: 'discover-places', filter: ['!', ['has', 'point_count']], paint: { 'circle-radius': 11, 'circle-color': '#fffdfb', 'circle-stroke-width': 2, 'circle-stroke-color': '#9a7a4e', 'circle-opacity-transition': { duration: 180 } } })
  map.addLayer({ id: 'discover-place-hit', type: 'circle', source: 'discover-places', filter: ['!', ['has', 'point_count']], paint: { 'circle-radius': 22, 'circle-opacity': 0 } })
}

function matchMapPalette(map: MapLibreMap) {
  map.getStyle().layers?.forEach((layer) => {
    const sourceLayer = 'source-layer' in layer ? String(layer['source-layer']) : ''
    if (layer.type === 'background') map.setPaintProperty(layer.id, 'background-color', '#fdf7f2')
    if (layer.type === 'fill') {
      if (sourceLayer === 'water') map.setPaintProperty(layer.id, 'fill-color', '#e4edf2')
      else if (sourceLayer === 'park' || (sourceLayer === 'landcover' && layer.id.includes('wood'))) map.setPaintProperty(layer.id, 'fill-color', '#e3eee6')
      else if (sourceLayer === 'building') {
        map.setPaintProperty(layer.id, 'fill-color', '#f9eee5')
        map.setPaintProperty(layer.id, 'fill-outline-color', '#eee1d5')
      } else map.setPaintProperty(layer.id, 'fill-color', '#fdf7f2')
    }
    if (layer.type === 'line') {
      if (sourceLayer === 'waterway') map.setPaintProperty(layer.id, 'line-color', '#e4edf2')
      else if (sourceLayer === 'transportation') map.setPaintProperty(layer.id, 'line-color', layer.id.includes('casing') ? '#eee1d5' : '#fffdfb')
      else if (sourceLayer === 'boundary') map.setPaintProperty(layer.id, 'line-color', '#eee1d5')
    }
    if (layer.type === 'symbol') {
      map.setPaintProperty(layer.id, 'text-color', '#7f5c2e')
      map.setPaintProperty(layer.id, 'text-halo-color', '#fdf7f2')
    }
  })
}
