import { statusCodes } from '#/server/common/constants/status-codes.js'
import { recordModuleLoggerError } from '#/test-helpers/module-logger-lines.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

const answered = (status, statusText) => ({
  ok: status < statusCodes.badRequest,
  status,
  statusText
})

describe('#logAndThrowWhenRefused', () => {
  const errors = recordModuleLoggerError()

  test('Should log the status as http.response.status_code, and the backend and reference numbers in the message, then throw carrying the status', () => {
    const refusal = () =>
      logAndThrowWhenRefused(
        answered(statusCodes.serviceUnavailable, 'Service Unavailable'),
        {
          doing: 'Failed to delete notifications',
          backend: 'plants-backend',
          referenceNumbers: ['26-ABC123', '26-DEF456']
        }
      )

    expect(refusal).toThrow(
      expect.objectContaining({
        message: 'Failed to delete notifications',
        status: statusCodes.serviceUnavailable,
        statusText: 'Service Unavailable'
      })
    )
    expect(
      errors.entriesWith(
        'Failed to delete notifications: backend plants-backend answered 503 Service Unavailable, referenceNumbers 26-ABC123 26-DEF456'
      )
    ).toEqual([
      {
        fields: {
          http: { response: { status_code: statusCodes.serviceUnavailable } }
        },
        message:
          'Failed to delete notifications: backend plants-backend answered 503 Service Unavailable, referenceNumbers 26-ABC123 26-DEF456'
      }
    ])
  })

  test('Should name no reference numbers when the call has none', () => {
    expect(() =>
      logAndThrowWhenRefused(
        answered(statusCodes.unauthorized, 'Unauthorized'),
        {
          doing: 'Failed to start DLQ replay-all',
          backend: 'dynamics-gateway'
        }
      )
    ).toThrow('Failed to start DLQ replay-all')
    expect(
      errors.entriesWith(
        'Failed to start DLQ replay-all: backend dynamics-gateway answered 401 Unauthorized'
      )
    ).toHaveLength(1)
  })
})
