import { accountLoginAction, accountSignupAction } from './account-auth'
import { apiPatch, apiPost } from '@/lib/api/server'

const redirectMock = jest.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT ${url}`)
})

jest.mock('next/navigation', () => ({
  redirect: (url: string) => redirectMock(url),
}))

jest.mock('@/lib/api/server', () => ({
  apiPost: jest.fn(),
  apiPatch: jest.fn(),
}))

jest.mock('@/lib/auth', () => ({
  setToken: jest.fn(),
  removeToken: jest.fn(),
}))

const mockedApiPost = apiPost as jest.MockedFunction<typeof apiPost>
const mockedApiPatch = apiPatch as jest.MockedFunction<typeof apiPatch>

function form(fields: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) data.set(key, value)
  return data
}

const credentials = { email: 'ana@example.com', password: 'password123' }

beforeEach(() => {
  mockedApiPost.mockReset().mockResolvedValue({ token: 'token', user: { customer: null } })
  mockedApiPatch.mockReset().mockResolvedValue({})
  redirectMock.mockClear()
})

test('signup redirects to a safe relative next path with auto-place', async () => {
  await expect(accountSignupAction(null, form({ ...credentials, next: '/main?cart=1&place=1' })))
    .rejects.toThrow('NEXT_REDIRECT /main?cart=1&place=1')
})

test('signup sends only the customer name to the profile update', async () => {
  const data = form({ ...credentials, name: 'Ana', phone: '+34 600 000 000', next: '/main?cart=1&place=1' })

  await expect(accountSignupAction(null, data)).rejects.toThrow('NEXT_REDIRECT /main?cart=1&place=1')
  expect(mockedApiPatch).toHaveBeenCalledWith('/customers/me', { customer: { name: 'Ana' } })
})

test.each(['//evil.com', 'https://evil.com', '/\\evil.com'])(
  'signup rejects unsafe next path %s',
  async (next) => {
    await expect(accountSignupAction(null, form({ ...credentials, next })))
      .rejects.toThrow('NEXT_REDIRECT /account')
  },
)

test('login redirects to a safe relative next path with auto-place', async () => {
  await expect(accountLoginAction(null, form({ ...credentials, next: '/main?cart=1&place=1' })))
    .rejects.toThrow('NEXT_REDIRECT /main?cart=1&place=1')
})

test.each(['//evil.com', 'https://evil.com'])(
  'login rejects unsafe next path %s',
  async (next) => {
    await expect(accountLoginAction(null, form({ ...credentials, next })))
      .rejects.toThrow('NEXT_REDIRECT /account')
  },
)
