import { createOrder } from './orders'
import { apiPost } from '@/lib/api/server'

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

test('createOrder redirects to the existing order tracker', async () => {
  mockedApiPost.mockResolvedValue({ order: { id: 'ord-1', access_token: 't/1' } })

  await expect(createOrder({
    shop_id: '00000000-0000-4000-8000-000000000001',
    customer_name: 'Ana',
    pickup_type: 'asap',
    items: [{
      menu_item_id: '00000000-0000-4000-8000-000000000002',
      quantity: 1,
      modifier_option_ids: [],
    }],
  })).rejects.toThrow('NEXT_REDIRECT /order/ord-1?token=t%2F1')

  expect(mockedApiPost).toHaveBeenCalledWith(
    '/shops/00000000-0000-4000-8000-000000000001/orders',
    expect.any(Object),
  )
})
