/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Discover } from './discover'
import type { DirectoryShop } from './shop-directory'

const getPlaces = jest.fn()
const refresh = jest.fn()
const replace = jest.fn()

jest.mock('@/server/queries/places', () => ({
  getPlaces: (...args: unknown[]) => getPlaces(...args),
}))
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh, replace }),
}))
jest.mock('next/link', () => ({
  __esModule: true,
  default({ children, href, ...props }: { children: ReactNode; href: string; onClick?: () => void }) {
    return <a href={href} {...props}>{children}</a>
  },
}))
jest.mock('./discover-map', () => ({
  DiscoverMap: ({ places, selected }: { places: unknown[]; selected: { type: 'partner'; slug: string } | { type: 'place'; id: string } | null }) => (
    <div
      data-testid="discover-map"
      data-place-count={places.length}
      data-selected={selected ? (selected.type === 'partner' ? selected.slug : selected.id) : ''}
    />
  ),
  MADRID_CENTER: { lat: 40.4168, lng: -3.7038 },
}))

function shop(overrides: Partial<DirectoryShop> = {}): DirectoryShop {
  return {
    name: 'Solo cafe',
    slug: 'main',
    address: 'Antonio Acuña 8',
    lat: null,
    lng: null,
    open_now: true,
    hours_configured: false,
    today: null,
    brand_color: null,
    display_font: 'dm_sans',
    hero_photo_url: null,
    cutouts: [],
    ...overrides,
  }
}

const listed = { id: 'node/1', name: 'Cafe Listed', address: null, lat: 40.41, lng: -3.71, opening_hours: null }

describe('Discover', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    window.localStorage.clear()
    getPlaces.mockReturnValue(new Promise(() => {}))
  })

  it('opens the only partner card even without coordinates or configured hours', async () => {
    render(<Discover shops={[shop()]} />)

    expect(screen.getByRole('heading', { name: 'Solo cafe' })).toBeInTheDocument()
    expect(screen.queryByText(/^(Open|Closed)/)).not.toBeInTheDocument()
    expect(screen.queryByText(/ km| m$/)).not.toBeInTheDocument()
    await waitFor(() => expect(getPlaces).toHaveBeenCalled())
  })

  it('hides listed pins and cards when Order ahead is selected', async () => {
    getPlaces.mockResolvedValue({ places: [listed] })
    render(<Discover shops={[]} />)

    expect(await screen.findByText('Cafe Listed')).toBeInTheDocument()
    expect(screen.getByTestId('discover-map')).toHaveAttribute('data-place-count', '1')
    fireEvent.click(screen.getByRole('button', { name: 'Order ahead' }))

    expect(screen.queryByText('Cafe Listed')).not.toBeInTheDocument()
    expect(screen.getByTestId('discover-map')).toHaveAttribute('data-place-count', '0')
  })

  it('shows the partner request error and retries the same queries', async () => {
    render(<Discover shops={[]} shopsError />)

    expect(await screen.findByText("Couldn't load shops you can order from.")).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(refresh).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(getPlaces).toHaveBeenCalledTimes(2))
  })

  it('shows the full error copy when both requests fail', async () => {
    getPlaces.mockResolvedValue({ places: [], error: true })
    render(<Discover shops={[]} shopsError />)

    expect(await screen.findByText("Couldn't load the map.")).toBeInTheDocument()
    expect(screen.getByText('Check your connection and try again.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('keeps the partner card when listed cafes fail', async () => {
    getPlaces.mockResolvedValue({ places: [], error: true })
    render(<Discover shops={[shop()]} />)

    expect(screen.getByRole('heading', { name: 'Solo cafe' })).toBeInTheDocument()
    expect(await screen.findByText("Couldn't load other cafés")).toBeInTheDocument()
    expect(screen.queryByText("Couldn't load the map.")).not.toBeInTheDocument()
  })

  it('selects the partner from the shop query and remembers its menu visit', async () => {
    render(<Discover shops={[shop(), shop({ slug: 'other', name: 'Other cafe' })]} initialShopSlug="main" />)

    const link = screen.getByRole('link', { name: 'View menu' })
    expect(link).toHaveAttribute('href', '/main?from=discover')
    fireEvent.click(link)

    expect(window.localStorage.getItem('solo-cafe.last-shop')).toBe('main')
  })

  it('shows the map error when there are no partners and listed cafes fail', async () => {
    getPlaces.mockResolvedValue({ places: [], error: true })
    render(<Discover shops={[]} />)

    expect(await screen.findByText("Couldn't load the map.")).toBeInTheDocument()
  })

  it('clears a listed selection when tapping the handle to open the list', async () => {
    getPlaces.mockResolvedValue({ places: [listed] })
    render(<Discover shops={[]} />)

    fireEvent.click(await screen.findByText('Cafe Listed'))
    expect(screen.getByTestId('discover-map')).toHaveAttribute('data-selected', listed.id)
    fireEvent.click(screen.getByRole('button', { name: 'Cafés in Madrid' }))

    expect(screen.getByTestId('discover-map')).toHaveAttribute('data-selected', '')
    expect(screen.getByRole('heading', { name: 'Cafés in Madrid' })).toBeInTheDocument()
  })

  it('clears a partner selection when dragging the handle to open the list', () => {
    render(<Discover shops={[shop(), shop({ slug: 'other', name: 'Other cafe' })]} initialShopSlug="main" />)

    const handle = screen.getByRole('button', { name: 'Cafés in Madrid' })
    handle.setPointerCapture = jest.fn()
    expect(screen.getByTestId('discover-map')).toHaveAttribute('data-selected', 'main')
    fireEvent(handle, new MouseEvent('pointerdown', { bubbles: true, clientY: 300 }))
    fireEvent(handle, new MouseEvent('pointermove', { bubbles: true, clientY: 200 }))
    fireEvent(handle, new MouseEvent('pointerup', { bubbles: true, clientY: 200 }))

    expect(screen.getByTestId('discover-map')).toHaveAttribute('data-selected', '')
    expect(screen.getByRole('heading', { name: 'Cafés in Madrid' })).toBeInTheDocument()
  })

  it('keeps the default single-partner map selection when opening the list', () => {
    render(<Discover shops={[shop()]} />)

    expect(screen.getByTestId('discover-map')).toHaveAttribute('data-selected', 'main')
    fireEvent.click(screen.getByRole('button', { name: 'Cafés in Madrid' }))

    expect(screen.getByTestId('discover-map')).toHaveAttribute('data-selected', 'main')
    expect(screen.getByRole('heading', { name: 'Cafés in Madrid' })).toBeInTheDocument()
  })

  it('cycles the sheet through mid, full and peek on handle taps', () => {
    render(<Discover shops={[]} />)
    const handle = screen.getByRole('button', { name: 'Cafés in Madrid' })

    fireEvent.click(handle)
    expect(handle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(handle)
    expect(handle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(handle)
    expect(handle).toHaveAttribute('aria-expanded', 'false')
  })
})
