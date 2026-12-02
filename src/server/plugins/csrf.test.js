import { describe, expect, test, vi } from 'vitest'

const configGetMock = vi.hoisted(() => vi.fn())

vi.mock('#/config/config.js', () => ({
  config: {
    get: configGetMock
  }
}))

const csrfWith = async ({ enabled, secure }) => {
  vi.resetModules()
  configGetMock.mockImplementation((key) => {
    if (key === 'csrf.cookie.secure') return secure
    if (key === 'csrf.enabled') return enabled
    return undefined
  })
  const { csrf } = await import('./csrf.js')
  return csrf
}

describe('csrf plugin', () => {
  test('Should set the cookie secure, http-only and same-site strict', async () => {
    const csrf = await csrfWith({ enabled: true, secure: true })

    expect(csrf.options.cookieOptions).toEqual({
      isSecure: true,
      isHttpOnly: true,
      isSameSite: 'Strict'
    })
  })

  test('Should skip every path when CSRF is turned off', async () => {
    const csrf = await csrfWith({ enabled: false, secure: false })

    expect([
      csrf.options.skip({ path: '/animals/notifications' }),
      csrf.options.skip({ path: '/health' })
    ]).toEqual([true, true])
  })

  test('Should skip the health check and the static assets when CSRF is on', async () => {
    const csrf = await csrfWith({ enabled: true, secure: false })

    expect([
      csrf.options.skip({ path: '/health' }),
      csrf.options.skip({ path: '/assets/application.js' }),
      csrf.options.skip({ path: '/public/index.html' })
    ]).toEqual([true, true, true])
  })

  test('Should protect the notification pages when CSRF is on', async () => {
    const csrf = await csrfWith({ enabled: true, secure: false })

    expect([
      csrf.options.skip({ path: '/animals/notifications' }),
      csrf.options.skip({ path: '/about' })
    ]).toEqual([false, false])
  })
})
