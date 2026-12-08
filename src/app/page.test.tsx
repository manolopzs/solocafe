/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react'
import Home from './page'

describe.each([390, 1440])('landing at %ipx', (width) => {
  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
  })

  it('is 4 sections, a waitlist band and a footer', () => {
    render(<Home />)
    const main = document.querySelector('main')
    expect(main).not.toBeNull()

    const sections = main!.querySelectorAll('section')
    expect(sections).toHaveLength(4)
    expect(main!.querySelectorAll('footer')).toHaveLength(1)

    const waitlist = main!.querySelector('[data-landing-waitlist]')
    expect(waitlist).not.toBeNull()
    expect(waitlist!.closest('section')).toBeNull()
    expect(screen.getByText('Get notified when the app launches.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Join waitlist' })).toBeInTheDocument()

    const glass = main!.querySelectorAll('.landing-glass')
    expect(glass).toHaveLength(2)
    expect(main!.querySelectorAll('[class*="backdrop-blur"]')).toHaveLength(0)

    const ctas = screen.getAllByRole('link', { name: 'Open your café' })
    expect(ctas.length).toBeGreaterThanOrEqual(2)
    for (const link of ctas) expect(link).toHaveAttribute('href', '/auth/signup')

    expect(screen.getAllByRole('link', { name: 'Student? Sign in to order →' }).length).toBeGreaterThanOrEqual(2)
    for (const link of screen.getAllByRole('link', { name: 'Student? Sign in to order →' })) {
      expect(link).toHaveAttribute('href', '/account/login')
    }
    expect(screen.getByRole('link', { name: 'See the bar screen →' })).toHaveAttribute('href', '/demo/kds')

    expect(screen.queryByRole('link', { name: /download the app/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /get the app/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /menu/i })).toBeNull()

    expect(screen.getByRole('heading', { level: 1, name: 'Your café, without the queue.' })).toBeInTheDocument()
    expect(main!.textContent).not.toMatch(/Starbucks|Do Eat/)
    expect(main!.textContent).not.toMatch(/\bcafe\b/i)
  })
})
