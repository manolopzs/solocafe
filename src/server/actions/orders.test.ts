import { createOrder } from './orders'
import { apiPost } from '@/lib/api/server'
import { ApiError } from '@/lib/api/client'

const redirectMock = jest.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`)
})

jest.mock('next/navigation', () => ({
  redirect: (url: string) => redirectMock(url),
}))

jest.mock('@/lib/api/server', () => ({
  apiPost: jest.fn(),
}))

const mockedApiPost = apiPost as jest.MockedFunction<typeof apiPost>
const input = {
  shop_id: '00000000-0000-4000-8000-000000000001',
  shop_slug: 'main',
  pickup_type: 'asap' as const,
  items: [{
    menu_item_id: '00000000-0000-4000-8000-000000000002',
    quantity: 1,
    modifier_option_ids: [],
  }],
}

beforeEach(() => {
  mockedApiPost.mockReset()
  redirectMock.mockClear()
})

test('createOrder omits customer identity and redirects to the existing order tracker', async () => {
  mockedApiPost.mockResolvedValue({ order: { id: 'ord-1', access_token: 't/1' } })

  await expect(createOrder(input)).rejects.toThrow('NEXT_REDIRECT /order/ord-1?token=t%2F1')

  expect(mockedApiPost).toHaveBeenCalledWith(
    '/shops/00000000-0000-4000-8000-000000000001/orders',
    {
      order: {
        pickup_type: 'asap',
        redeem_loyalty: false,
        items: input.items,
      },
    },
  )
})

test('createOrder redirects sign-in-required responses to signup with the cart return path', async () => {
  mockedApiPost.mockRejectedValue(new ApiError('sign_in_required', 401, { error: 'sign_in_required' }))

  await expect(createOrder(input)).rejects.toThrow(
    'NEXT_REDIRECT /account/signup?next=%2Fmain%3Fcart%3D1',
  )
})
