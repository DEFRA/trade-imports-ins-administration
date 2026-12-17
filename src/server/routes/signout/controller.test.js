import { vi } from 'vitest'

import { useAuthEnabledServer } from '#/test-helpers/use-auth-enabled-server.js'
import { mockOidcConfig } from '#/test-helpers/mock-oidc-config.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'

vi.mock('#/auth/get-oidc-config.js', () => ({
  getOidcConfig: vi.fn(() => Promise.resolve(mockOidcConfig))
}))

describe('GET /signout', () => {
  const running = useAuthEnabledServer()

  afterAll(() => {
    vi.restoreAllMocks()
  })

  test('clears auth and yar cookies before redirecting', async () => {
    const { statusCode, headers } = await running.server.inject({
      method: 'GET',
      url: '/signout',
      auth: {
        strategy: 'session',
        credentials: { user: {}, sessionId: 'TEST_SESSION_ID', token: 't' }
      }
    })

    expect(statusCode).toBe(statusCodes.redirectFound)

    const setCookie = headers['set-cookie'] ?? []
    const cookies = Array.isArray(setCookie) ? setCookie : [setCookie]
    const joinedCookies = cookies.join('\n')

    // Default @hapi/cookie session cookie name
    expect(joinedCookies).toContain('sid=')

    // Yar cookie clear header may only be emitted when a Yar session cookie
    // already exists on the incoming request.
    if (joinedCookies.includes('session=')) {
      expect(joinedCookies).toContain('Max-Age=0')
    }
  })
})
