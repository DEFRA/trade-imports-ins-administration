import Boom from '@hapi/boom'

import { catchAll } from './errors.js'
import { statusCodes } from '../constants/status-codes.js'
import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'
import {
  ECS_PLATFORM_FIELDS,
  ecsError,
  recordEcsLogLines,
  recordingLogger
} from '#/test-helpers/ecs-log-lines.js'

describe('#errors', () => {
  const running = useAuthDisabledServer()
  const ecsLog = recordEcsLogLines()

  beforeAll(() => {
    running.server.route({
      method: 'GET',
      path: '/fails-with/{statusCode}',
      options: { auth: false },
      handler: (request) => {
        throw Boom.boomify(new Error('Mock error'), {
          statusCode: Number(request.params.statusCode)
        })
      }
    })
  })

  const headingOf = (payload) =>
    payload.match(/<h1[^>]*>\s*(\d+)\s*<\/h1>/)?.[1]

  test('Should provide expected Not Found page', async () => {
    const { payload, statusCode } = await running.server.inject({
      method: 'GET',
      url: '/non-existent-path'
    })

    expect(payload).toContain(
      'Page not found | trade-imports-ins-administration'
    )
    expect(headingOf(payload)).toBe(String(statusCodes.notFound))
    expect(statusCode).toBe(statusCodes.notFound)
  })

  test.each([
    [statusCodes.forbidden, 'Forbidden'],
    [statusCodes.unauthorized, 'Unauthorized'],
    [statusCodes.badRequest, 'Bad Request'],
    [statusCodes.imATeapot, 'Something went wrong'],
    [statusCodes.internalServerError, 'Something went wrong']
  ])(
    'Should answer a failing request with %i as the page headed with that status and saying "%s"',
    async (failingStatusCode, message) => {
      const { payload, statusCode } = await running.server.inject({
        method: 'GET',
        url: `/fails-with/${failingStatusCode}`
      })

      expect(statusCode).toBe(failingStatusCode)
      expect(headingOf(payload)).toBe(String(failingStatusCode))
      expect(payload).toContain(`${message} | trade-imports-ins-administration`)
      expect(payload).toContain(`<p>${message}</p>`)
    }
  )

  test('Should log one error line for a request failing with an internal server error', async () => {
    await running.server.inject({
      method: 'GET',
      url: `/fails-with/${statusCodes.internalServerError}`
    })

    expect(ecsLog.linesWithMessage('Request failed')).toHaveLength(1)
    expect(ecsLog.levelledMessages()).toContainEqual({
      level: 'error',
      message: 'Request failed'
    })
  })
})

describe('#catchAll', () => {
  const toolkit = { view: () => ({ code: () => 'the page' }) }
  const requestFailing = (statusCode, logger) => ({
    response: Object.assign(new Error('Mock error'), {
      isBoom: true,
      output: { statusCode }
    }),
    logger
  })

  test.each([
    statusCodes.notFound,
    statusCodes.forbidden,
    statusCodes.unauthorized,
    statusCodes.badRequest,
    statusCodes.imATeapot
  ])('Should log nothing for a %i answer', (statusCode) => {
    const logger = recordingLogger()

    catchAll(requestFailing(statusCode, logger), toolkit)

    expect(logger.entries).toEqual([])
  })

  test('Should log one error line with the error and the status for an internal server error', () => {
    const logger = recordingLogger()

    catchAll(requestFailing(statusCodes.internalServerError, logger), toolkit)

    expect(logger.entries).toEqual([
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'error',
        message: 'Request failed',
        http: { response: { status_code: statusCodes.internalServerError } },
        error: ecsError(new Error('Mock error'))
      }
    ])
  })
})
