import { statusCodes } from '#/server/common/constants/status-codes.js'
import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'

describe('#serveStaticFiles', () => {
  const running = useAuthDisabledServer()

  describe('When secure context is disabled', () => {
    test('Should serve favicon as expected', async () => {
      const { statusCode } = await running.server.inject({
        method: 'GET',
        url: '/favicon.ico'
      })

      expect(statusCode).toBe(statusCodes.noContent)
    })
  })
})
