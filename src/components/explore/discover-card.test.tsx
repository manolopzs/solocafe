/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { ListedCard, PartnerCard } from './discover-card'
import type { DirectoryShop } from './shop-directory'

jest.mock('next/link', () => ({
  __esModule: true,
  default({ children, href, ...props }: { children: ReactNode; href: string; onClick?: () => void }) {
    return <a href={href} {...props}>{children}</a>
  },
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

describe('PartnerCard hours', () => {
  it('hides hours when hours are not configured', () => {
    render(<PartnerCard shop={shop({ open_now: true })} />)

    expect(screen.queryByText(/Open|Closed/)).not.toBeInTheDocument()
    expect(screen.getByText('Solo cafe')).toBeInTheDocument()
  })

  it('shows saved today hours when configured', () => {
    render(<PartnerCard shop={shop({ hours_configured: true, today: { open: '08:00', close: '20:00' } })} />)

    expect(screen.getByText('Open · 08:00 to 20:00')).toBeInTheDocument()
  })

  it('shows the saved opening time when closed', () => {
    render(<PartnerCard shop={shop({ hours_configured: true, open_now: false, today: { open: '08:30', close: '20:00' } })} />)

    expect(screen.getByText('Closed · opens at 08:30')).toBeInTheDocument()
  })
})

describe('ListedCard', () => {
  const place = { id: 'node/1', name: 'Cafe Listed', address: 'Mayor 1', lat: 40.41, lng: -3.71, opening_hours: 'Mo-Fr 08:00-18:00' }

  it('has Get directions and no ordering action', () => {
    render(<ListedCard place={place} />)

    expect(screen.getByRole('link', { name: 'Get directions' })).toHaveAttribute('href', 'geo:40.41,-3.71?q=Cafe%20Listed')
    expect(screen.queryByText('View menu')).not.toBeInTheDocument()
    expect(screen.queryByText(/Not on Solo/)).not.toBeInTheDocument()
  })

  it('omits long raw hours', () => {
    render(<ListedCard place={{ ...place, opening_hours: 'Mo-Fr 08:00-18:00; Sa-Su 09:00-19:00; PH off' }} />)

    expect(screen.queryByText(/Mo-Fr/)).not.toBeInTheDocument()
  })
})
