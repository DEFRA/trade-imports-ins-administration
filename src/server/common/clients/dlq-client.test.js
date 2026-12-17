import { statusCodes } from '#/server/common/constants/status-codes.js'
import { ANIMALS_ADMIN_SECRET_HEADER } from './animals-admin-secret-header.js'
import { dlqClient } from './dlq-client.js'
import { config } from '#/config/config.js'
import {
  refuses,
  notOkAnswerLine,
  servesJson,
  useBackendAnswers
} from '#/test-helpers/backend-answers.js'
import { recordCdpCheckedLines } from '#/test-helpers/ecs-log-lines.js'

const GATEWAY = config.get('dynamicsGatewayApi.baseUrl')
const TRACING_HEADER = config.get('tracing.header')
const ADMIN_SECRET = config.get('tradeImportsAnimalsAdminSecret')
const TRACE_ID = 'trace-123'

describe('#dlqClient', () => {
  const { answerWith, bodyOf, calls, headerOf } = useBackendAnswers()
  const ecsLog = recordCdpCheckedLines()

  describe('list', () => {
    test('Should GET the DLQ with the default limit and no admin secret', async () => {
      const body = { messages: [{ id: 'id-1' }], approximate_count: 1 }
      answerWith(() => servesJson(body))

      const result = await dlqClient.list(TRACE_ID)

      expect(calls()).toEqual([
        { method: 'GET', url: `${GATEWAY}/dlq/notifications?limit=10` }
      ])
      expect(headerOf(0, TRACING_HEADER)).toBe(TRACE_ID)
      expect(headerOf(0, ANIMALS_ADMIN_SECRET_HEADER)).toBeNull()
      expect(result).toEqual(body)
    })

    test('Should pass a custom limit', async () => {
      answerWith(() => servesJson({}))

      await dlqClient.list(TRACE_ID, { limit: 5 })

      expect(calls()).toEqual([
        { method: 'GET', url: `${GATEWAY}/dlq/notifications?limit=5` }
      ])
    })

    test('Should throw, carrying the status, and log the failure at error when the gateway fails', async () => {
      answerWith(() =>
        refuses(statusCodes.serviceUnavailable, 'Service Unavailable')
      )

      await expect(dlqClient.list(TRACE_ID)).rejects.toMatchObject({
        message: 'Failed to list DLQ messages',
        status: statusCodes.serviceUnavailable
      })

      expect(ecsLog.lines()).toEqual([
        notOkAnswerLine({
          level: 'error',
          message: 'Failed to list DLQ messages',
          status: statusCodes.serviceUnavailable,
          tenantMessage:
            'backend dynamics-gateway, statusText Service Unavailable'
        })
      ])
    })
  })

  describe('replayAll', () => {
    test('Should POST to /replay-all with the admin secret and no body', async () => {
      answerWith(() => servesJson({}))

      await dlqClient.replayAll(TRACE_ID)

      expect(calls()).toEqual([
        { method: 'POST', url: `${GATEWAY}/dlq/notifications/replay-all` }
      ])
      expect(headerOf(0, TRACING_HEADER)).toBe(TRACE_ID)
      expect(headerOf(0, ANIMALS_ADMIN_SECRET_HEADER)).toBe(ADMIN_SECRET)
      expect(bodyOf(0)).toBeNull()
    })

    test('Should throw, carrying the status, and log the refusal at warn when the gateway refuses', async () => {
      answerWith(() => refuses(statusCodes.unauthorized, 'Unauthorized'))

      await expect(dlqClient.replayAll(TRACE_ID)).rejects.toMatchObject({
        message: 'Failed to start DLQ replay-all',
        status: statusCodes.unauthorized
      })

      expect(ecsLog.lines()).toEqual([
        notOkAnswerLine({
          level: 'warn',
          message: 'Failed to start DLQ replay-all',
          status: statusCodes.unauthorized,
          tenantMessage: 'backend dynamics-gateway, statusText Unauthorized'
        })
      ])
    })
  })

  describe('deleteAll', () => {
    test('Should POST to /delete-all with the admin secret and no body', async () => {
      answerWith(() => servesJson({}))

      await dlqClient.deleteAll(TRACE_ID)

      expect(calls()).toEqual([
        { method: 'POST', url: `${GATEWAY}/dlq/notifications/delete-all` }
      ])
      expect(headerOf(0, TRACING_HEADER)).toBe(TRACE_ID)
      expect(headerOf(0, ANIMALS_ADMIN_SECRET_HEADER)).toBe(ADMIN_SECRET)
      expect(bodyOf(0)).toBeNull()
    })

    test('Should throw, carrying the status, and log the failure at error when the gateway fails', async () => {
      answerWith(() =>
        refuses(statusCodes.internalServerError, 'Internal Server Error')
      )

      await expect(dlqClient.deleteAll(TRACE_ID)).rejects.toMatchObject({
        message: 'Failed to start DLQ delete-all',
        status: statusCodes.internalServerError
      })

      expect(ecsLog.lines()).toEqual([
        notOkAnswerLine({
          level: 'error',
          message: 'Failed to start DLQ delete-all',
          status: statusCodes.internalServerError,
          tenantMessage:
            'backend dynamics-gateway, statusText Internal Server Error'
        })
      ])
    })
  })
})
