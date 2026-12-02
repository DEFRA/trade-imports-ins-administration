import { vi } from 'vitest'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'

vi.mock('#/config/config.js', async (importOriginal) => {
  const { authDisabledConfig } =
    await import('#/test-helpers/auth-disabled-config.js')
  return authDisabledConfig(importOriginal)
})

describe('#homeController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should provide expected response', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/'
    })

    expect(result).toEqual(expect.stringContaining('Home |'))
    expect(statusCode).toBe(statusCodes.ok)
  })

  test('Should lead to the plant notifications area, under its own journey heading', async () => {
    const { result } = await server.inject({ method: 'GET', url: '/' })

    expect(result).toEqual(expect.stringContaining('>Plants</h2>'))
    expect(result).toEqual(
      expect.stringContaining('href="/plants/notifications"')
    )
  })

  test('Should caption the dashboard with the service this is, and lead to every animals admin area', async () => {
    const { result } = await server.inject({ method: 'GET', url: '/' })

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
