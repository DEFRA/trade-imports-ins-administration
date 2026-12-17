import Boom from '@hapi/boom'

import { catchAll } from './errors.js'
import { statusCodes } from '../constants/status-codes.js'
import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'
import {
  ecsError,
  ecsHttpRequest,
  ecsLine,
  recordCdpCheckedLines,
  cdpCheckedRecordingLogger
} from '#/test-helpers/ecs-log-lines.js'

describe('#errors', () => {
  const running = useAuthDisabledServer()
  const ecsLog = recordCdpCheckedLines()
  const failure = new Error('Mock error')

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
    running.server.route({
      method: 'GET',
      path: '/fails',
      options: { auth: false },
      handler: () => {
        throw failure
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

  test('Should log one whole error line, with the trace id, the request fields, the status and the error, for a request failing with an internal server error', async () => {
    await running.server.inject({
      method: 'GET',
      url: '/fails',
      headers: { 'x-cdp-request-id': 'trace-1' }
    })

    expect(ecsLog.linesWithMessage('Request failed')).toEqual([
      ecsLine({
        level: 'error',
        message: 'Request failed',
        fields: {
          trace: { id: 'trace-1' },
          url: { path: '/fails' },
          http: {
            request: ecsHttpRequest(),
            response: { status_code: statusCodes.internalServerError }
          },
          error: ecsError(failure)
        }
      })
    ])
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
    const logger = cdpCheckedRecordingLogger()

    catchAll(requestFailing(statusCode, logger), toolkit)

    expect(logger.entries).toEqual([])
  })

  test('Should log one error line with the error and the status for an internal server error', () => {
    const logger = cdpCheckedRecordingLogger()

    catchAll(requestFailing(statusCodes.internalServerError, logger), toolkit)

    expect(logger.entries).toEqual([
      ecsLine({
        level: 'error',
        message: 'Request failed',
        fields: {
          http: { response: { status_code: statusCodes.internalServerError } },
          error: ecsError(new Error('Mock error'))
        }
      })
    ])
  })
})
