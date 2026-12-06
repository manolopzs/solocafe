import { publicGet } from '@/server/queries/public-get'

export interface PublicPlace {
  id: string
  name: string
  address: string | null
  lat: number
  lng: number
  opening_hours: string | null
}

export interface PlaceBbox {
  minLat: number
  minLng: number
  maxLat: number
  maxLng: number
}

export interface PlacesResult {
  places: PublicPlace[]
  error?: boolean
}

export async function getPlaces(bbox?: PlaceBbox): Promise<PlacesResult> {
  const params = new URLSearchParams()
  if (bbox) {
    params.set('min_lat', String(bbox.minLat))
    params.set('min_lng', String(bbox.minLng))
    params.set('max_lat', String(bbox.maxLat))
    params.set('max_lng', String(bbox.maxLng))
  }
  const query = params.toString()

  try {
    const data = await publicGet<{ places: PublicPlace[] }>(`/public/places${query ? `?${query}` : ''}`)
    return { places: data.places ?? [] }
  } catch {
    return { places: [], error: true }
  }
}
