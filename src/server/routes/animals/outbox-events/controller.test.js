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

const ANIMALS_BACKEND = 'http://localhost:8085'
const DLQ_URL = 'http://localhost:8088/dlq/notifications'

const anEvent = {
  aggregateVersion: 1,
  eventType: 'SomeType',
  timestamp: '2026-07-13T10:00:00Z'
}

describe('#outboxEventsController', () => {
  let server
  const { answerWith, calls } = useBackendAnswers()

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  const answerPerService = ({ outboxEvents, deadLetterQueue, replay }) =>
    answerWith((request) => {
      const { pathname } = new URL(request.url)
      if (pathname.endsWith('/outbox-events')) return outboxEvents
      if (pathname.endsWith('/replay')) return replay
      return deadLetterQueue
    })

  const serving = ({ events = [], queueDepth = 0 } = {}) =>
    answerPerService({
      outboxEvents: servesJson(events),
      deadLetterQueue: servesJson({
        messages: [],
        approximate_count: queueDepth
      })
    })

  describe('GET /animals/outbox-events', () => {
    test('Should render the search form, and reach no backend, when no reference number is given', async () => {
      serving()

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/outbox-events'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(expect.stringContaining('Outbox events |'))
      expect(result).toEqual(expect.stringContaining('id="referenceNumber"'))
      expect(result).not.toEqual(expect.stringContaining('govuk-table'))
      expect(calls()).toEqual([])
    })

    test('Should ask the backend for the notification events and render them', async () => {
      const referenceNumber = 'DRAFT.IMP.2026.abc123'
      serving({
        events: [
          {
            ...anEvent,
            eventType:
              'uk.gov.defra.imports.notification.NotificationSubmitted',
            data: { referenceNumber }
          },
          {
            ...anEvent,
            aggregateVersion: 2,
            eventType:
              'uk.gov.defra.imports.notification.NotificationSubmitted',
            data: { referenceNumber }
          }
        ]
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: `/animals/outbox-events?referenceNumber=${referenceNumber}`
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(calls()).toEqual([
        {
          method: 'GET',
          url: `${ANIMALS_BACKEND}/notifications/${referenceNumber}/outbox-events`
        },
        { method: 'GET', url: `${DLQ_URL}?limit=1` }
      ])
      expect(result).toEqual(expect.stringContaining('govuk-table'))
      expect(result).toEqual(
        expect.stringContaining(
          'uk.gov.defra.imports.notification.NotificationSubmitted'
        )
      )
      expect(result).toEqual(expect.stringContaining('View JSON'))
    })

    test('Should offer a replay, carrying the reference number, when events exist', async () => {
      const referenceNumber = 'GBN-AG-26-ABC123'
      serving({ events: [anEvent] })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: `/animals/outbox-events?referenceNumber=${referenceNumber}`
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(expect.stringContaining('Replay all events'))
      expect(result).toEqual(
        expect.stringContaining(
          `name="referenceNumber" value="${referenceNumber}"`
        )
      )
    })

    test('Should caption the page with the service this is, and submit its forms to the outbox routes under this journey', async () => {
      serving({ events: [anEvent] })

      const { result } = await server.inject({
        method: 'GET',
        url: '/animals/outbox-events?referenceNumber=GBN-AG-26-ABC123'
      })

      expect(result).toEqual(
        expect.stringContaining(
          'data-testid="app-heading-caption">trade-imports-ins-administration'
        )
      )
      expect(result).toEqual(
        expect.stringContaining('action="/animals/outbox-events"')
      )
      expect(result).toEqual(
        expect.stringContaining('action="/animals/outbox-events/replay"')
      )
    })

    test('Should warn how many messages sit on the dead-letter queue when it is not empty', async () => {
      serving({ events: [anEvent], queueDepth: 3 })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/outbox-events?referenceNumber=GBN-AG-26-ABC123'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(
        expect.stringContaining('approximately 3 message(s)')
      )
      expect(result).toEqual(expect.stringContaining('Replay all events'))
    })

    test('Should give no dead-letter warning when the queue is empty', async () => {
      serving({ events: [anEvent] })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/outbox-events?referenceNumber=GBN-AG-26-ABC123'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).not.toEqual(
        expect.stringContaining('Consider clearing or redriving')
      )
    })

    test('Should still render the events when the gateway refuses the dead-letter check', async () => {
      answerPerService({
        outboxEvents: servesJson([anEvent]),
        deadLetterQueue: refuses(
          statusCodes.serviceUnavailable,
          'Service Unavailable'
        )
      })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/outbox-events?referenceNumber=GBN-AG-26-ABC123'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(expect.stringContaining('govuk-table'))
      expect(result).toEqual(expect.stringContaining('Replay all events'))
    })

    test('Should reach the gateway for no dead-letter check when the notification has no events', async () => {
      serving({ events: [] })

      await server.inject({
        method: 'GET',
        url: '/animals/outbox-events?referenceNumber=GBN-AG-26-ABSENT'
      })

      expect(calls()).toEqual([
        {
          method: 'GET',
          url: `${ANIMALS_BACKEND}/notifications/GBN-AG-26-ABSENT/outbox-events`
        }
      ])
    })

    test('Should render the empty state, naming the reference number, when the notification has no events', async () => {
      const referenceNumber = 'DRAFT.IMP.2026.unknown'
      serving({ events: [] })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: `/animals/outbox-events?referenceNumber=${referenceNumber}`
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(
        expect.stringContaining('No outbox events found for')
      )
      expect(result).toEqual(expect.stringContaining(referenceNumber))
      expect(result).not.toEqual(expect.stringContaining('govuk-table'))
    })

    test('Should answer 500 when the backend refuses the events call', async () => {
      answerPerService({
        outboxEvents: refuses(
          statusCodes.serviceUnavailable,
          'Service Unavailable'
        ),
        deadLetterQueue: servesJson({ messages: [], approximate_count: 0 })
      })

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/outbox-events?referenceNumber=DRAFT.IMP.2026.abc123'
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
    })

    test('Should confirm the replay after a replayed redirect', async () => {
      serving({ events: [anEvent] })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/outbox-events?referenceNumber=GBN-AG-26-ABC123&replayed=1'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(
        expect.stringContaining('All outbox events have been re-published')
      )
    })

    test('Should show the replay failure after a replay-failed redirect', async () => {
      serving({ events: [anEvent] })

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/animals/outbox-events?referenceNumber=GBN-AG-26-ABC123&error=replay-failed'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(
        expect.stringContaining('There was a problem replaying the events')
      )
    })
  })

  describe('POST /animals/outbox-events/replay', () => {
    const replayRequest = (payload) =>
      server.inject({
        method: 'POST',
        url: '/animals/outbox-events/replay',
        payload,
        headers: { 'content-type': 'application/x-www-form-urlencoded' }
      })

    test('Should ask the backend to replay, then redirect back to the notification with the replay confirmed', async () => {
      const referenceNumber = 'GBN-AG-26-ABC123'
      answerPerService({ replay: servesJson({ eventsReplayed: 2 }) })

      const { statusCode, headers } = await replayRequest(
        `referenceNumber=${encodeURIComponent(referenceNumber)}`
      )

      expect(calls()).toEqual([
        {
          method: 'POST',
          url: `${ANIMALS_BACKEND}/notifications/${referenceNumber}/replay`
        }
      ])
      expect(statusCode).toBe(statusCodes.redirectFound)
      expect(headers.location).toBe(
        '/animals/outbox-events?referenceNumber=GBN-AG-26-ABC123&replayed=1'
      )
    })

    test('Should redirect with the replay failed when the backend refuses it', async () => {
      answerPerService({
        replay: refuses(
          statusCodes.internalServerError,
          'Internal Server Error'
        )
      })

      const { statusCode, headers } = await replayRequest(
        'referenceNumber=GBN-AG-26-ABC123'
      )

      expect(statusCode).toBe(statusCodes.redirectFound)
      expect(headers.location).toBe(
        '/animals/outbox-events?referenceNumber=GBN-AG-26-ABC123&error=replay-failed'
      )
    })

    test('Should reach the backend for no replay, and redirect with the reference missing, when none is given', async () => {
      answerPerService({ replay: servesJson({ eventsReplayed: 0 }) })

      const { statusCode, headers } = await replayRequest('')

      expect(statusCode).toBe(statusCodes.redirectFound)
      expect(headers.location).toBe('/animals/outbox-events?error=missing-ref')
      expect(calls()).toEqual([])
    })
  })
})
