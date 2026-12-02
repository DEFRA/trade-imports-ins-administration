import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import {
  refuses,
  servesJson,
  useBackendAnswers
} from '#/test-helpers/backend-answers.js'

vi.mock('#/config/config.js', async (importOriginal) => {
  const { authDisabledConfig } =
    await import('#/test-helpers/auth-disabled-config.js')
  return authDisabledConfig(importOriginal)
})

const REDIRECT = 302

describe('#dlqEventsController', () => {
  let server
  const { answerWith, calls } = useBackendAnswers()

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  const gatewayServing = (queue) => answerWith(() => servesJson(queue))

  describe('GET /animals/dlq-events', () => {
    test('Should ask the gateway for the first 20 messages and render them', async () => {
      gatewayServing({
        messages: [
          { id: 'evt-1', message_group_id: 'group-a', body: '{"key":"a"}' }
        ],
        approximate_count: 5
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/dlq-events'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(calls()).toEqual([
        {
          method: 'GET',
          url: 'http://localhost:8088/dlq/notifications?limit=20'
        }
      ])
      expect(result).toEqual(expect.stringContaining('DLQ process'))
      expect(result).toEqual(expect.stringContaining('evt-1'))
      expect(result).toEqual(expect.stringContaining('group-a'))
      expect(result).toEqual(expect.stringContaining('View JSON'))
      expect(result).toEqual(expect.stringContaining('approximately 5'))
    })

    test('Should caption the page with the service this is, and submit its form to the dead-letter route under this journey', async () => {
      gatewayServing({
        messages: [
          { id: 'evt-1', message_group_id: 'group-a', body: '{"key":"a"}' }
        ],
        approximate_count: 1
      })

      const { result } = await server.inject({
        method: 'GET',
        url: '/animals/dlq-events'
      })

      expect(result).toEqual(
        expect.stringContaining(
          'data-testid="app-heading-caption">trade-imports-ins-administration'
        )
      )
      expect(result).toEqual(
        expect.stringContaining('action="/animals/dlq-events"')
      )
    })

    test('Should show an error banner when the gateway refuses the list call', async () => {
      answerWith(() => refuses(503, 'Service Unavailable'))

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/dlq-events'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(
        expect.stringContaining(
          'There was a problem contacting the gateway. Please try again.'
        )
      )
      expect(result).toEqual(
        expect.stringContaining('no messages on the dead-letter queue')
      )
    })

    test('Should render the empty state when there are no messages', async () => {
      gatewayServing({ messages: [], approximate_count: 0 })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/dlq-events'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(
        expect.stringContaining('no messages on the dead-letter queue')
      )
      expect(result).not.toEqual(expect.stringContaining('govuk-table'))
    })

    test.each([
      ['?replayed=1', 'Replay-all started'],
      ['?deleted=1', 'Delete-all started'],
      [
        '?error=action-failed',
        'There was a problem contacting the gateway. Please try again.'
      ],
      [
        '?error=invalid-action',
        'That was not a recognised action. Please try again.'
      ]
    ])(
      'Should show a banner after a %s redirect',
      async (queryString, expectedBannerText) => {
        gatewayServing({ messages: [], approximate_count: 0 })

        const { result } = await server.inject({
          method: 'GET',
          url: `/animals/dlq-events${queryString}`
        })

        expect(result).toEqual(expect.stringContaining(expectedBannerText))
      }
    )

    test('Should render a non-JSON message body as-is', async () => {
      gatewayServing({
        messages: [
          { id: 'evt-1', message_group_id: 'group-a', body: 'not json' }
        ],
        approximate_count: 1
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/dlq-events'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(expect.stringContaining('not json'))
    })
  })

  describe('POST /animals/dlq-events', () => {
    test('Should ask the gateway to replay every message, then redirect with a success banner', async () => {
      answerWith(() => servesJson({}))

      const { statusCode, headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: { action: 'replay-all' }
      })

      expect(calls()).toEqual([
        {
          method: 'POST',
          url: 'http://localhost:8088/dlq/notifications/replay-all'
        }
      ])
      expect(statusCode).toBe(REDIRECT)
      expect(headers.location).toBe('/animals/dlq-events?replayed=1')
    })

    test('Should ask the gateway to delete every message, then redirect with a success banner', async () => {
      answerWith(() => servesJson({}))

      const { headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: { action: 'delete-all' }
      })

      expect(calls()).toEqual([
        {
          method: 'POST',
          url: 'http://localhost:8088/dlq/notifications/delete-all'
        }
      ])
      expect(headers.location).toBe('/animals/dlq-events?deleted=1')
    })

    test('Should redirect with action-failed when the gateway refuses the call', async () => {
      answerWith(() => refuses(503, 'Service Unavailable'))

      const { headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: { action: 'replay-all' }
      })

      expect(headers.location).toBe('/animals/dlq-events?error=action-failed')
    })

    test('Should reach the gateway for no unrecognised action, and redirect with invalid-action', async () => {
      answerWith(() => servesJson({}))

      const { headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: { action: 'not-a-real-action' }
      })

      expect(calls()).toEqual([])
      expect(headers.location).toBe('/animals/dlq-events?error=invalid-action')
    })

    test('Should reach the gateway for no missing action, and redirect with invalid-action', async () => {
      answerWith(() => servesJson({}))

      const { headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: {}
      })

      expect(calls()).toEqual([])
      expect(headers.location).toBe('/animals/dlq-events?error=invalid-action')
    })
  })
})
