import { vi } from 'vitest'

import { useAuthEnabledServer } from '#/test-helpers/use-auth-enabled-server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { mockOidcConfig } from '#/test-helpers/mock-oidc-config.js'

vi.mock('#/auth/get-oidc-config.js', () => ({
  getOidcConfig: vi.fn(() => Promise.resolve(mockOidcConfig))
}))

describe('GET /health with authentication on', () => {
  const running = useAuthEnabledServer()

  test('Should answer a request carrying no session, so the platform can check the service is up', async () => {
    const { result, statusCode } = await running.server.inject({
      method: 'GET',
      url: '/health'
    })

    expect(statusCode).toBe(statusCodes.ok)
    expect(result).toEqual({ message: 'success' })
  })
})
