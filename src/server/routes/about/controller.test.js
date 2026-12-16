import { statusCodes } from '#/server/common/constants/status-codes.js'
import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'

describe('#aboutController', () => {
  const running = useAuthDisabledServer()

  test('Should provide expected response', async () => {
    const { result, statusCode } = await running.server.inject({
      method: 'GET',
      url: '/about'
    })

    expect(result).toEqual(expect.stringContaining('About |'))
    expect(statusCode).toBe(statusCodes.ok)
  })
})
