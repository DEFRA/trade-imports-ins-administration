import { dlqClient } from './dlq-client.js'
import { config } from '#/config/config.js'
import {
  refuses,
  servesJson,
  useBackendAnswers
} from '#/test-helpers/backend-answers.js'
import {
  ECS_PLATFORM_FIELDS,
  recordEcsLogLines
} from '#/test-helpers/ecs-log-lines.js'

const GATEWAY = config.get('dynamicsGatewayApi.baseUrl')
const TRACING_HEADER = config.get('tracing.header')
const ADMIN_SECRET = config.get('tradeImportsAnimalsAdminSecret')
const ADMIN_SECRET_HEADER = 'Trade-Imports-Animals-Admin-Secret'
const TRACE_ID = 'trace-123'

const refusalLine = ({ level, message, status, statusText }) => ({
  ...ECS_PLATFORM_FIELDS,
  'log.level': level,
  message,
  http: { response: { status_code: status } },
  tenant: { message: `backend dynamics-gateway, statusText ${statusText}` }
})

describe('#dlqClient', () => {
  const { answerWith, calls, headerOf } = useBackendAnswers()
  const ecsLog = recordEcsLogLines()

  describe('list', () => {
    test('Should GET the DLQ with the default limit and no admin secret', async () => {
      const body = { messages: [{ id: 'id-1' }], approximate_count: 1 }
      answerWith(() => servesJson(body))

      const result = await dlqClient.list(TRACE_ID)

      expect(calls()).toEqual([
        { method: 'GET', url: `${GATEWAY}/dlq/notifications?limit=10` }
      ])
      expect(headerOf(0, TRACING_HEADER)).toBe(TRACE_ID)
      expect(headerOf(0, ADMIN_SECRET_HEADER)).toBeNull()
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
      answerWith(() => refuses(503, 'Service Unavailable'))

      await expect(dlqClient.list(TRACE_ID)).rejects.toMatchObject({
        message: 'Failed to list DLQ messages',
        status: 503
      })

      expect(ecsLog.lines()).toEqual([
        refusalLine({
          level: 'error',
          message: 'Failed to list DLQ messages',
          status: 503,
          statusText: 'Service Unavailable'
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
      expect(headerOf(0, ADMIN_SECRET_HEADER)).toBe(ADMIN_SECRET)
    })

    test('Should throw, carrying the status, and log the refusal at warn when the gateway refuses', async () => {
      answerWith(() => refuses(401, 'Unauthorized'))

      await expect(dlqClient.replayAll(TRACE_ID)).rejects.toMatchObject({
        message: 'Failed to start DLQ replay-all',
        status: 401
      })

      expect(ecsLog.lines()).toEqual([
        refusalLine({
          level: 'warn',
          message: 'Failed to start DLQ replay-all',
          status: 401,
          statusText: 'Unauthorized'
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
      expect(headerOf(0, ADMIN_SECRET_HEADER)).toBe(ADMIN_SECRET)
    })

    test('Should throw, carrying the status, and log the failure at error when the gateway fails', async () => {
      answerWith(() => refuses(500, 'Internal Server Error'))

      await expect(dlqClient.deleteAll(TRACE_ID)).rejects.toMatchObject({
        message: 'Failed to start DLQ delete-all',
        status: 500
      })

      expect(ecsLog.lines()).toEqual([
        refusalLine({
          level: 'error',
          message: 'Failed to start DLQ delete-all',
          status: 500,
          statusText: 'Internal Server Error'
        })
      ])
    })
  })
})
