import { statusCodes } from '#/server/common/constants/status-codes.js'
import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'

describe('#homeController', () => {
  const running = useAuthDisabledServer()

  test('Should provide expected response', async () => {
    const { result, statusCode } = await running.server.inject({
      method: 'GET',
      url: '/'
    })

    expect(result).toEqual(expect.stringContaining('Home |'))
    expect(statusCode).toBe(statusCodes.ok)
  })

  test('Should lead to the plant notifications area, under its own journey heading', async () => {
    const { result } = await running.server.inject({ method: 'GET', url: '/' })

    expect(result).toEqual(expect.stringContaining('>Plants</h2>'))
    expect(result).toEqual(
      expect.stringContaining('href="/plants/notifications"')
    )
  })

  test('Should caption the dashboard with the service this is, and lead to every animals admin area', async () => {
    const { result } = await running.server.inject({ method: 'GET', url: '/' })

    expect(result).toEqual(
      expect.stringContaining(
        'data-testid="app-heading-caption">trade-imports-ins-administration'
      )
    )
    expect(result).toEqual(
      expect.stringContaining('href="/animals/notifications"')
    )
    expect(result).toEqual(
      expect.stringContaining('href="/animals/outbox-events"')
    )
    expect(result).toEqual(
      expect.stringContaining('href="/animals/dlq-events"')
    )
  })
})
