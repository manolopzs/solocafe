import type { Metadata } from 'next'
import { Discover } from '@/components/explore/discover'
import { ExploreGeolocation } from '@/components/explore/explore-geolocation'
import { getPublicShops, withMenuCutouts } from '@/server/queries/explore'

export const instant = false

export const metadata: Metadata = {
  title: 'Discover',
}

function originFromParams(lat?: string, lng?: string) {
  if (!lat || !lng) return undefined
  const latitude = Number(lat)
  const longitude = Number(lng)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return undefined
  return { lat: latitude, lng: longitude }
}

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ lat?: string; lng?: string; shop?: string }>
}) {
  const { lat, lng, shop } = await searchParams
  const origin = originFromParams(lat, lng)
  const directory = await getPublicShops(origin, { includeClosed: true })
  const cards = await withMenuCutouts(directory.shops)

  return (
    <>
      <ExploreGeolocation hasOrigin={origin != null} />
      <Discover shops={cards} shopsError={directory.error} origin={origin} initialShopSlug={shop} />
    </>
  )
}
