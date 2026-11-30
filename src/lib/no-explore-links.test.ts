import { readFileSync } from 'node:fs'
import { join } from 'node:path'

describe('Discover navigation', () => {
  it('keeps the four customer tabs in the specified order', () => {
    const source = readFileSync(join(__dirname, '..', 'components/order/bottom-nav.tsx'), 'utf8')
    const home = source.indexOf("label: 'Home'")
    const discover = source.indexOf("label: 'Discover'")
    const orders = source.indexOf("label: 'Orders'")
    const account = source.indexOf("label: 'Account'")

    expect(home).toBeGreaterThanOrEqual(0)
    expect(discover).toBeGreaterThan(home)
    expect(orders).toBeGreaterThan(discover)
    expect(account).toBeGreaterThan(orders)
    expect(source).toContain("href: '/explore'")
  })
})
