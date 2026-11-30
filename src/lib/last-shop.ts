export const LAST_SHOP_KEY = 'solo-cafe.last-shop'

export function rememberLastShop(slug: string) {
  try {
    window.localStorage.setItem(LAST_SHOP_KEY, slug)
  } catch {}
}

export function readLastShop(): string | null {
  try {
    return window.localStorage.getItem(LAST_SHOP_KEY)
  } catch {
    return null
  }
}

export function subscribeToLastShop(onChange: () => void) {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

export function noLastShop() {
  return null
}

export function sortLastShopFirst<T extends { slug: string }>(shops: T[], slug: string | null): T[] {
  if (!slug) return shops
  const index = shops.findIndex((shop) => shop.slug === slug)
  if (index <= 0) return shops
  return [shops[index], ...shops.slice(0, index), ...shops.slice(index + 1)]
}
