/** @jest-environment jsdom */
import { render, waitFor } from '@testing-library/react'
import { DiscoverMap } from './discover-map'
import type { DirectoryShop } from './shop-directory'

const mockMaps: Array<Record<string, jest.Mock>> = []
const mockMarkers: Array<{ element: HTMLElement; lngLat: [number, number] }> = []

jest.mock('maplibre-gl', () => ({
  Map: jest.fn().mockImplementation(() => {
    const sources: Record<string, { setData: jest.Mock; getClusterExpansionZoom: jest.Mock }> = {}
    const map: Record<string, jest.Mock> = {
      on: jest.fn((event: string, callback: () => void) => {
        if (event === 'load') queueMicrotask(callback)
      }),
      addSource: jest.fn((id: string) => {
        sources[id] = { setData: jest.fn(), getClusterExpansionZoom: jest.fn().mockResolvedValue(15) }
      }),
      addLayer: jest.fn(),
      getSource: jest.fn((id: string) => sources[id]),
      getStyle: jest.fn(() => ({ layers: [] })),
      setPaintProperty: jest.fn(),
      setFilter: jest.fn(),
      setPadding: jest.fn(),
      jumpTo: jest.fn(),
      easeTo: jest.fn(),
      queryRenderedFeatures: jest.fn(() => []),
      remove: jest.fn(),
    }
    mockMaps.push(map)
    return map
  }),
  Marker: jest.fn().mockImplementation(({ element }: { element: HTMLElement }) => {
    const marker = {
      element,
      lngLat: [0, 0] as [number, number],
      setLngLat(lngLat: [number, number]) {
        marker.lngLat = lngLat
        return marker
      },
      addTo() {
        return marker
      },
      remove: jest.fn(),
    }
    mockMarkers.push(marker)
    return marker
  }),
}), { virtual: true })

function shop(overrides: Partial<DirectoryShop>): DirectoryShop {
  return {
    name: 'Partner',
    slug: 'partner',
    address: null,
    lat: null,
    lng: null,
    open_now: true,
    hours_configured: false,
    today: null,
    brand_color: null,
    display_font: 'dm_sans',
    hero_photo_url: null,
    ...overrides,
  }
}

describe('DiscoverMap', () => {
  beforeEach(() => {
    mockMaps.length = 0
    mockMarkers.length = 0
    window.matchMedia = jest.fn().mockReturnValue({ matches: true })
  })

  it('never creates a partner pin unless both coordinates are present', async () => {
    render(
      <DiscoverMap
        shops={[shop({}), shop({ slug: 'located', lat: 40.42, lng: -3.7 }), shop({ slug: 'lat-only', lat: 40.43 })]}
        places={[]}
        filter="all"
        selected={null}
        resetKey={0}
        sheetHeight={200}
        onSelect={jest.fn()}
        onError={jest.fn()}
      />,
    )

    await waitFor(() => expect(mockMarkers).toHaveLength(1))
    expect(mockMarkers[0].element.dataset.partnerSlug).toBe('located')
    expect(mockMarkers[0].lngLat).toEqual([-3.7, 40.42])
    expect(mockMarkers[0].element.querySelectorAll('span span')).toHaveLength(0)
  })

  it('uses the keyless style and disables native corner controls', async () => {
    const maplibre = jest.requireMock('maplibre-gl') as { Map: jest.Mock }
    const { getByTestId } = render(
      <DiscoverMap
        shops={[]}
        places={[]}
        filter="all"
        selected={null}
        resetKey={0}
        sheetHeight={0}
        onSelect={jest.fn()}
        onError={jest.fn()}
      />,
    )

    await waitFor(() => expect(maplibre.Map).toHaveBeenCalled())
    const wrapper = getByTestId('discover-map')
    const mapContainer = maplibre.Map.mock.calls.at(-1)?.[0].container as HTMLElement
    expect(wrapper).toHaveClass('absolute', 'inset-0', 'bg-background')
    expect(wrapper).toHaveAttribute('aria-label', 'Cafés in Madrid')
    expect(mapContainer.parentElement).toBe(wrapper)
    expect(mapContainer).toHaveClass('h-full', 'w-full')
    expect(maplibre.Map).toHaveBeenCalledWith(expect.objectContaining({
      style: 'https://tiles.openfreemap.org/styles/positron',
      attributionControl: false,
      maplibreLogo: false,
      center: [-3.7038, 40.4168],
      zoom: 13,
    }))
  })
})
