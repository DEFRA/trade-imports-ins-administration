import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { dlqClient } from '#/server/common/clients/dlq-client.js'

vi.mock('#/config/config.js', async (importOriginal) => {
  const { authDisabledConfig } =
    await import('#/test-helpers/auth-disabled-config.js')
  return authDisabledConfig(importOriginal)
})

vi.mock('#/server/common/clients/dlq-client.js', () => ({
  dlqClient: {
    list: vi.fn(),
    replayAll: vi.fn(),
    deleteAll: vi.fn()
  }
}))

const REDIRECT = 302

describe('#dlqEventsController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('GET /animals/dlq-events', () => {
    test('Should list the first 20 messages and render the table', async () => {
      dlqClient.list.mockResolvedValue({
        messages: [
          {
            id: 'evt-1',
            message_group_id: 'group-a',
            body: '{"key":"a"}'
          }
        ],
        approximate_count: 5
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/dlq-events'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(dlqClient.list).toHaveBeenCalledWith(expect.any(String), {
        limit: 20
      })
      expect(result).toEqual(expect.stringContaining('DLQ process'))
      expect(result).toEqual(expect.stringContaining('evt-1'))
      expect(result).toEqual(expect.stringContaining('group-a'))
      expect(result).toEqual(expect.stringContaining('View JSON'))
      expect(result).toEqual(expect.stringContaining('approximately 5'))
    })

    test('Should show an error banner when the gateway list call fails', async () => {
      dlqClient.list.mockRejectedValue(new Error('gateway down'))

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
      dlqClient.list.mockResolvedValue({ messages: [], approximate_count: 0 })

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
        dlqClient.list.mockResolvedValue({
          messages: [],
          approximate_count: 0
        })

        const { result } = await server.inject({
          method: 'GET',
          url: `/animals/dlq-events${queryString}`
        })

        expect(result).toEqual(expect.stringContaining(expectedBannerText))
      }
    )

    test('Should render a non-JSON message body as-is', async () => {
      dlqClient.list.mockResolvedValue({
        messages: [
          {
            id: 'evt-1',
            message_group_id: 'group-a',
            body: 'not json'
          }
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

  describe('POST /dlq-events', () => {
    test('Should start a replay-all and redirect with a success banner', async () => {
      dlqClient.replayAll.mockResolvedValue()

      const { statusCode, headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: { action: 'replay-all' }
      })

      expect(dlqClient.replayAll).toHaveBeenCalledWith(expect.any(String))
      expect(statusCode).toBe(REDIRECT)
      expect(headers.location).toBe('/animals/dlq-events?replayed=1')
    })

    test('Should start a delete-all and redirect with a success banner', async () => {
      dlqClient.deleteAll.mockResolvedValue()

      const { headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: { action: 'delete-all' }
      })

      expect(dlqClient.deleteAll).toHaveBeenCalledWith(expect.any(String))
      expect(headers.location).toBe('/animals/dlq-events?deleted=1')
    })

    test('Should redirect with action-failed when the gateway call throws', async () => {
      dlqClient.replayAll.mockRejectedValue(new Error('gateway down'))

      const { headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: { action: 'replay-all' }
      })

      expect(headers.location).toBe('/animals/dlq-events?error=action-failed')
    })

    test('Should redirect with invalid-action and not call the gateway for an unrecognised action', async () => {
      const { headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: { action: 'not-a-real-action' }
      })

      expect(dlqClient.replayAll).not.toHaveBeenCalled()
      expect(dlqClient.deleteAll).not.toHaveBeenCalled()
      expect(headers.location).toBe('/animals/dlq-events?error=invalid-action')
    })

    test('Should redirect with invalid-action when no action is supplied', async () => {
      const { headers } = await server.inject({
        method: 'POST',
        url: '/animals/dlq-events',
        payload: {}
      })

      expect(dlqClient.replayAll).not.toHaveBeenCalled()
      expect(dlqClient.deleteAll).not.toHaveBeenCalled()
      expect(headers.location).toBe('/animals/dlq-events?error=invalid-action')
    })
  })
})
