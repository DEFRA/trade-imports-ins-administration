import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { refuses, useBackendAnswers } from '#/test-helpers/backend-answers.js'
import { ecsLine, recordCdpCheckedLines } from '#/test-helpers/ecs-log-lines.js'
import {
  restoreConfigAfterEach,
  setConfigForDescribe
} from '#/test-helpers/test-config.js'
import { useAuthDisabled } from '#/test-helpers/use-auth-disabled.js'
import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'
import { config, envVarNameOf } from '#/config/config.js'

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
  setConfigForDescribe(sessionPageSettings)
  const { answerWith, answerWithJson, calls, headersOf } = useBackendAnswers()
  const ecsLog = recordCdpCheckedLines()
  const running = useAuthDisabledServer()

  test('Should show the live session, and ask the auth service with the session cookie and the browser headers that tell a page load', async () => {
    answerWithJson(lukeAtTheRebels)

    const { result, statusCode, headers } = await running.server.inject({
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
    answerWithJson(lukeAtTheRebels)

    await running.server.inject({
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
    const { statusCode, headers } = await running.server.inject({
      method: 'GET',
      url: '/next/session?from=dashboard',
      headers: { 'x-forwarded-prefix': '/administration' }
    })

    expect({
      statusCode,
      location: headers.location,
      calls: calls(),
      logged: ecsLog.linesWithMessage(
        'No live session, sending the browser to sign in'
      )
    }).toEqual({
      statusCode: statusCodes.redirectFound,
      location: signInUrlReturningTo(
        '/administration/next/session?from=dashboard'
      ),
      calls: [],
      logged: [
        ecsLine({
          level: 'info',
          message: 'No live session, sending the browser to sign in',
          fields: { event: { reason: 'no-session-cookie' } }
        })
      ]
    })
  })

  test('Should return to the page with no prefix when the request was not forwarded', async () => {
    const { headers } = await running.server.inject({
      method: 'GET',
      url: '/next/session'
    })

    expect(headers.location).toBe(signInUrlReturningTo('/next/session'))
  })

  test.each([
    ['//evil.example', '//evil.example'],
    ['administration', 'administration'],
    ['/administration/', '/administration/'],
    ['/a b', '/a b'],
    [`/${'x'.repeat(70)} y`, `/${'x'.repeat(63)}`]
  ])(
    'Should leave a forwarded prefix of %s out of the return path, and log it at warn in tenant.message, cut to 64 characters',
    async (forwardedPrefix, logged) => {
      const { headers } = await running.server.inject({
        method: 'GET',
        url: '/next/session',
        headers: { 'x-forwarded-prefix': forwardedPrefix }
      })

      expect({
        location: headers.location,
        warned: ecsLog.linesWithMessage(
          'Forwarded prefix is not a path, left out of the return path'
        )
      }).toEqual({
        location: signInUrlReturningTo('/next/session'),
        warned: [
          ecsLine({
            level: 'warn',
            message:
              'Forwarded prefix is not a path, left out of the return path',
            fields: {
              event: { reason: 'forwarded-prefix-refused' },
              tenant: { message: `forwardedPrefix ${logged}` }
            }
          })
        ]
      })
    }
  )

  test.each(['session-unknown', 'session-expired'])(
    'Should send the browser to sign in, and log the refusal at info, when the auth service answers 401 %s',
    async (code) => {
      answerWith(() => sessionRefused(code))

      const { statusCode, headers } = await running.server.inject({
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
        logged: ecsLog.linesWithMessage(
          'No live session, sending the browser to sign in'
        )
      }).toEqual({
        statusCode: statusCodes.redirectFound,
        location: signInUrlReturningTo('/administration/next/session'),
        logged: [
          ecsLine({
            level: 'info',
            message: 'No live session, sending the browser to sign in',
            fields: { event: { reason: code } }
          })
        ]
      })
    }
  )

  test('Should answer 500 when the auth service fails', async () => {
    answerWith(() =>
      refuses(statusCodes.internalServerError, 'Internal Server Error')
    )

    const { statusCode } = await running.server.inject({
      method: 'GET',
      url: '/next/session',
      headers: { cookie: SESSION_COOKIE }
    })

    expect(statusCode).toBe(statusCodes.internalServerError)
  })
})

describe('#nextSessionController switched off', () => {
  useAuthDisabled()
  const ecsLog = recordCdpCheckedLines()
  restoreConfigAfterEach(Object.keys(sessionPageSettings))

  test.each(Object.keys(sessionPageSettings))(
    'Should answer 404 Not Found, and log the variable that sets it as missing in tenant.message, when %s is not set',
    async (key) => {
      const envVar = envVarNameOf(key)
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
        logged: ecsLog.linesWithMessage(
          'Session page not served, its settings are not set'
        )
      }).toEqual({
        statusCode: statusCodes.notFound,
        logged: [
          ecsLine({
            level: 'info',
            message: 'Session page not served, its settings are not set',
            fields: {
              event: { reason: 'next-session-not-configured' },
              tenant: { message: `missingSettings ${envVar}` }
            }
          })
        ]
      })
    }
  )
})
