import { vi } from 'vitest'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import {
  refuses,
  servesJson,
  useBackendAnswers
} from '#/test-helpers/backend-answers.js'
import {
  recordModuleLoggerInfo,
  recordModuleLoggerWarn
} from '#/test-helpers/module-logger-lines.js'
import {
  restoreConfigAfterEach,
  setConfigForDescribe
} from '#/test-helpers/restore-config-after-each.js'
import { config } from '#/config/config.js'

vi.mock('#/config/config.js', async (importOriginal) => {
  const { authDisabledConfig } =
    await import('#/test-helpers/auth-disabled-config.js')
  return authDisabledConfig(importOriginal)
})

const sessionPageSettings = {
  'tradeImportsAuthApi.baseUrl': 'http://auth.test',
  'insPublic.baseUrl': 'http://localhost:3004'
}

const SESSION_COOKIE = '__Host-ins-session=sealed-1'
const pageLoadHeaders = {
  'sec-fetch-site': 'same-origin',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-dest': 'document',
  accept: 'text/html,application/xhtml+xml'
}
const lukeAtTheRebels = {
  displayName: 'Luke Skywalker',
  organisationId: 'org-rebels',
  organisationName: 'Rebels',
  roles: ['Notifier'],
  lastSeenAt: '2026-12-11T10:05:00.123Z'
}

const sessionRefused = (code) => ({
  body: JSON.stringify({ status: statusCodes.unauthorized, code }),
  status: statusCodes.unauthorized,
  headers: { 'Content-Type': 'application/problem+json' }
})

const signInUrlReturningTo = (returnPath) =>
  `http://localhost:3004/auth/next/sign-in?${new URLSearchParams({ returnPath })}`

describe('#nextSessionController', () => {
  let server
  setConfigForDescribe(sessionPageSettings)
  const { answerWith, calls, headersOf } = useBackendAnswers()
  const info = recordModuleLoggerInfo()
  const warnings = recordModuleLoggerWarn()

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should show the live session, and ask the auth service with the session cookie and the browser headers that tell a page load', async () => {
    answerWith(() => servesJson(lukeAtTheRebels))

    const { result, statusCode, headers } = await server.inject({
      method: 'GET',
      url: '/next/session',
      headers: { cookie: SESSION_COOKIE, ...pageLoadHeaders }
    })

    expect({
      statusCode,
      cacheControl: headers['cache-control'],
      calls: calls(),
      sentHeaders: headersOf(0)
    }).toEqual({
      statusCode: statusCodes.ok,
      cacheControl: 'no-store',
      calls: [{ method: 'POST', url: 'http://auth.test/sessions/checks' }],
      sentHeaders: expect.objectContaining({
        'ins-session-token': 'sealed-1',
        'ins-browser-fetch-site': 'same-origin',
        'ins-browser-fetch-mode': 'navigate',
        'ins-browser-fetch-dest': 'document',
        'ins-browser-accept': 'text/html,application/xhtml+xml'
      })
    })
    expect(result).toEqual(expect.stringContaining('Luke Skywalker'))
    expect(result).toEqual(expect.stringContaining('Rebels (org-rebels)'))
    expect(result).toEqual(expect.stringContaining('Notifier'))
    expect(result).toEqual(expect.stringContaining('2026-12-11T10:05:00.123Z'))
  })

  test('Should pass on no browser header the browser did not send', async () => {
    answerWith(() => servesJson(lukeAtTheRebels))

    await server.inject({
      method: 'GET',
      url: '/next/session',
      headers: { cookie: SESSION_COOKIE }
    })

    expect(
      Object.keys(headersOf(0)).filter((name) =>
        name.startsWith('ins-browser-')
      )
    ).toEqual([])
  })

  test('Should send the browser to sign in, returning to the page under its forwarded prefix with its query, without asking the auth service, when there is no session cookie', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'GET',
      url: '/next/session?from=dashboard',
      headers: { 'x-forwarded-prefix': '/administration' }
    })

    expect({
      statusCode,
      location: headers.location,
      calls: calls(),
      logged: info.entriesWith(
        'No live session, sending the browser to sign in'
      )
    }).toEqual({
      statusCode: statusCodes.redirectFound,
      location: signInUrlReturningTo(
        '/administration/next/session?from=dashboard'
      ),
      calls: [],
      logged: [
        {
          fields: { event: { reason: 'no-session-cookie' } },
          message: 'No live session, sending the browser to sign in'
        }
      ]
    })
  })

  test('Should return to the page with no prefix when the request was not forwarded', async () => {
    const { headers } = await server.inject({
      method: 'GET',
      url: '/next/session'
    })

    expect(headers.location).toBe(signInUrlReturningTo('/next/session'))
  })

  test.each([
    ['//evil.example', '"//evil.example"'],
    ['administration', '"administration"'],
    ['/administration/', '"/administration/"'],
    ['/a b', '"/a b"'],
    [`/${'x'.repeat(70)} y`, `"/${'x'.repeat(63)}"`]
  ])(
    'Should leave a forwarded prefix of %s out of the return path, and log it at warn, cut to 64 characters',
    async (forwardedPrefix, logged) => {
      const { headers } = await server.inject({
        method: 'GET',
        url: '/next/session',
        headers: { 'x-forwarded-prefix': forwardedPrefix }
      })

      expect({
        location: headers.location,
        warned: warnings.entriesWith(
          `X-Forwarded-Prefix is not a path, left out of the return path: ${logged}`
        ).length
      }).toEqual({
        location: signInUrlReturningTo('/next/session'),
        warned: 1
      })
    }
  )

  test.each(['session-unknown', 'session-expired'])(
    'Should send the browser to sign in, and log the refusal at info, when the auth service answers 401 %s',
    async (code) => {
      answerWith(() => sessionRefused(code))

      const { statusCode, headers } = await server.inject({
        method: 'GET',
        url: '/next/session',
        headers: {
          cookie: SESSION_COOKIE,
          'x-forwarded-prefix': '/administration'
        }
      })

      expect({
        statusCode,
        location: headers.location,
        logged: info.entriesWith(
          'No live session, sending the browser to sign in'
        )
      }).toEqual({
        statusCode: statusCodes.redirectFound,
        location: signInUrlReturningTo('/administration/next/session'),
        logged: [
          {
            fields: { event: { reason: code } },
            message: 'No live session, sending the browser to sign in'
          }
        ]
      })
    }
  )

  test('Should answer 500 when the auth service fails', async () => {
    answerWith(() =>
      refuses(statusCodes.internalServerError, 'Internal Server Error')
    )

    const { statusCode } = await server.inject({
      method: 'GET',
      url: '/next/session',
      headers: { cookie: SESSION_COOKIE }
    })

    expect(statusCode).toBe(statusCodes.internalServerError)
  })
})

describe('#nextSessionController switched off', () => {
  const info = recordModuleLoggerInfo()
  restoreConfigAfterEach(Object.keys(sessionPageSettings))

  test.each([
    ['tradeImportsAuthApi.baseUrl', 'TRADE_IMPORTS_AUTH_URL'],
    ['insPublic.baseUrl', 'INS_PUBLIC_BASE_URL']
  ])(
    'Should answer 404 Not Found, and log the setting missing, when %s is not set',
    async (key, envVar) => {
      for (const [settingKey, value] of Object.entries(sessionPageSettings)) {
        config.set(settingKey, settingKey === key ? null : value)
      }
      const server = await createServer()
      await server.initialize()

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/next/session'
      })

      await server.stop({ timeout: 0 })
      expect({
        statusCode,
        logged: info.entriesWith(`/next/session not served: ${envVar} not set`)
      }).toEqual({
        statusCode: statusCodes.notFound,
        logged: [
          {
            fields: { event: { reason: 'next-session-not-configured' } },
            message: `/next/session not served: ${envVar} not set`
          }
        ]
      })
    }
  )
})
