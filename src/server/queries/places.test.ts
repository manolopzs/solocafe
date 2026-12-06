import { getPlaces } from './places'

const publicGet = jest.fn()
jest.mock('@/server/queries/public-get', () => ({
  publicGet: (...args: unknown[]) => publicGet(...args),
}))

describe('getPlaces', () => {
  beforeEach(() => {
    publicGet.mockReset()
  })

  it('builds the bbox query string', async () => {
    publicGet.mockResolvedValueOnce({ places: [] })

    await getPlaces({ minLat: 40.3, minLng: -3.8, maxLat: 40.5, maxLng: -3.6 })

    expect(publicGet).toHaveBeenCalledWith(
      '/public/places?min_lat=40.3&min_lng=-3.8&max_lat=40.5&max_lng=-3.6',
    )
  })

  it('omits the query string without a bbox', async () => {
    publicGet.mockResolvedValueOnce({ places: [] })

    await getPlaces()

    expect(publicGet).toHaveBeenCalledWith('/public/places')
  })

  it('returns an empty list and an error flag on failure', async () => {
    publicGet.mockRejectedValueOnce(new Error('network'))

    await expect(getPlaces()).resolves.toEqual({ places: [], error: true })
  })
})
