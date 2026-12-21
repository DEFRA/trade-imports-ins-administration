import { statusCodes } from '#/server/common/constants/status-codes.js'
import { notOkAnswerLine } from '#/test-helpers/backend-answers.js'
import { recordCdpCheckedLines } from '#/test-helpers/ecs-log-lines.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

const answered = (status, statusText) => ({
  ok: status < statusCodes.badRequest,
  status,
  statusText
})

describe('#logAndThrowWhenRefused', () => {
  const ecsLog = recordCdpCheckedLines()

  test('Should log a failure at error with the backend, the references and the operator, then throw carrying the status', () => {
    const refusal = () =>
      logAndThrowWhenRefused(
        answered(statusCodes.serviceUnavailable, 'Service Unavailable'),
        {
          doing: 'Failed to delete notifications',
          backend: 'plants-backend',
          referenceNumbers: ['26-ABC123', '26-DEF456'],
          userId: 'user-1'
        }
      )

    expect(refusal).toThrow(
      expect.objectContaining({
        message: 'Failed to delete notifications',
        status: statusCodes.serviceUnavailable,
        statusText: 'Service Unavailable'
      })
    )
    expect(ecsLog.lines()).toEqual([
      notOkAnswerLine({
        level: 'error',
        message: 'Failed to delete notifications',
        status: statusCodes.serviceUnavailable,
        user: { id: 'user-1' },
        tenantMessage:
          'backend plants-backend, statusText Service Unavailable, referenceNumbers 26-ABC123,26-DEF456'
      })
    ])
  })

  test('Should log a refusal at warn, with one reference as event.reference', () => {
    expect(() =>
      logAndThrowWhenRefused(answered(statusCodes.notFound, 'Not Found'), {
        doing: 'Failed to get outbox events',
        backend: 'animals-backend',
        referenceNumbers: ['GBN-AG-26-ABC123']
      })
    ).toThrow('Failed to get outbox events')
    expect(ecsLog.lines()).toEqual([
      notOkAnswerLine({
        level: 'warn',
        message: 'Failed to get outbox events',
        status: statusCodes.notFound,
        event: { reference: 'GBN-AG-26-ABC123' },
        tenantMessage: 'backend animals-backend, statusText Not Found'
      })
    ])
  })

  test('Should log and throw nothing when the backend answers ok', () => {
    expect(() =>
      logAndThrowWhenRefused(answered(statusCodes.ok, 'OK'), {
        doing: 'Failed to start DLQ replay-all',
        backend: 'dynamics-gateway'
      })
    ).not.toThrow()
    expect(ecsLog.lines()).toEqual([])
  })
})
