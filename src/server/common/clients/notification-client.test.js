import { statusCodes } from '#/server/common/constants/status-codes.js'
import { ANIMALS_ADMIN_SECRET_HEADER } from './animals-admin-secret-header.js'
import { notificationClient } from './notification-client.js'
import { config } from '#/config/config.js'
import {
  refuses,
  notOkAnswerLine,
  servesJson,
  useBackendAnswers
} from '#/test-helpers/backend-answers.js'
import { recordCdpCheckedLines } from '#/test-helpers/ecs-log-lines.js'

const BACKEND = config.get('tradeImportsAnimalsBackendApi.baseUrl')
const TRACING_HEADER = config.get('tracing.header')
const ADMIN_SECRET = config.get('tradeImportsAnimalsAdminSecret')
const TRACE_ID = 'trace-123'
const USER_ID = 'user-abc-123'

describe('#notificationClient', () => {
  const { answerWith, calls, headerOf, payloadOf } = useBackendAnswers()
  const ecsLog = recordCdpCheckedLines()

  describe('getAllReferenceNumbers', () => {
    test('Should send GET request with default page=0 and return the page', async () => {
      const responseBody = {
        content: ['GBN-AG-26-ABC123', 'GBN-AG-26-DEF456'],
        page: 0,
        totalPages: 1
      }
      answerWith(() => servesJson(responseBody))

      const result = await notificationClient.getAllReferenceNumbers(TRACE_ID)

      expect(calls()).toEqual([
        {
          method: 'GET',
          url: `${BACKEND}/notifications/reference-numbers?page=0`
        }
      ])
      expect(headerOf(0, TRACING_HEADER)).toBe(TRACE_ID)
      expect(result).toEqual(responseBody)
    })

    test('Should send GET request with custom page param', async () => {
      answerWith(() => servesJson({ content: [], page: 2 }))

      await notificationClient.getAllReferenceNumbers(TRACE_ID, { page: 2 })

      expect(calls()).toEqual([
        {
          method: 'GET',
          url: `${BACKEND}/notifications/reference-numbers?page=2`
        }
      ])
    })

    test('Should throw an error carrying the status when the request fails', async () => {
      answerWith(() =>
        refuses(statusCodes.internalServerError, 'Internal Server Error')
      )

      await expect(
        notificationClient.getAllReferenceNumbers(TRACE_ID)
      ).rejects.toMatchObject({
        message: 'Failed to get all notification reference numbers',
        status: statusCodes.internalServerError,
        statusText: 'Internal Server Error'
      })
    })
  })

  describe('delete', () => {
    test('Should send DELETE request to /notifications with reference numbers', async () => {
      answerWith(() => servesJson({}))

      await notificationClient.delete(
        ['GBN-AG-26-ABC123', 'GBN-AG-26-DEF456'],
        TRACE_ID,
        USER_ID
      )

      expect(calls()).toEqual([
        { method: 'DELETE', url: `${BACKEND}/notifications` }
      ])
      expect(headerOf(0, TRACING_HEADER)).toBe(TRACE_ID)
      expect(headerOf(0, 'User-Id')).toBe(USER_ID)
      expect(headerOf(0, ANIMALS_ADMIN_SECRET_HEADER)).toBe(ADMIN_SECRET)
      expect(await payloadOf(0)).toEqual([
        'GBN-AG-26-ABC123',
        'GBN-AG-26-DEF456'
      ])
    })

    test('Should reject with userId is required error when no user is given', async () => {
      await expect(notificationClient.delete([], TRACE_ID)).rejects.toThrow(
        'userId is required to delete notifications'
      )
      expect(calls()).toEqual([])
    })

    test('Should throw an error carrying the status when the request fails', async () => {
      answerWith(() =>
        refuses(statusCodes.internalServerError, 'Internal Server Error')
      )

      await expect(
        notificationClient.delete(['GBN-AG-26-ABC123'], TRACE_ID, USER_ID)
      ).rejects.toMatchObject({
        message: 'Failed to delete notifications',
        status: statusCodes.internalServerError,
        statusText: 'Internal Server Error'
      })
    })
  })

  describe('deleteAll', () => {
    test('Should send DELETE request to /notifications/all and return how many went', async () => {
      answerWith(() => servesJson({ notificationsDeleted: 4231 }))

      const result = await notificationClient.deleteAll(TRACE_ID, USER_ID)

      expect(calls()).toEqual([
        { method: 'DELETE', url: `${BACKEND}/notifications/all` }
      ])
      expect(headerOf(0, TRACING_HEADER)).toBe(TRACE_ID)
      expect(headerOf(0, 'User-Id')).toBe(USER_ID)
      expect(headerOf(0, ANIMALS_ADMIN_SECRET_HEADER)).toBe(ADMIN_SECRET)
      expect(result).toEqual({ notificationsDeleted: 4231 })
    })

    test('Should reject with userId is required error when no user is given', async () => {
      await expect(notificationClient.deleteAll(TRACE_ID)).rejects.toThrow(
        'userId is required to delete notifications'
      )
      expect(calls()).toEqual([])
    })

    test('Should throw an error carrying the status when the request fails', async () => {
      answerWith(() => refuses(statusCodes.unauthorized, 'Unauthorized'))

      await expect(
        notificationClient.deleteAll(TRACE_ID, USER_ID)
      ).rejects.toMatchObject({
        message: 'Failed to delete all notifications',
        status: statusCodes.unauthorized,
        statusText: 'Unauthorized'
      })
    })
  })

  describe('replay', () => {
    const referenceNumber = 'GBN-AG-26-ABC123'

    test('Should send POST request to /notifications/{ref}/replay and return response body', async () => {
      answerWith(() => servesJson({ eventsReplayed: 2 }))

      const result = await notificationClient.replay(
        referenceNumber,
        TRACE_ID,
        USER_ID
      )

      expect(calls()).toEqual([
        {
          method: 'POST',
          url: `${BACKEND}/notifications/${referenceNumber}/replay`
        }
      ])
      expect(headerOf(0, TRACING_HEADER)).toBe(TRACE_ID)
      expect(headerOf(0, 'User-Id')).toBe(USER_ID)
      expect(headerOf(0, ANIMALS_ADMIN_SECRET_HEADER)).toBe(ADMIN_SECRET)
      expect(result).toEqual({ eventsReplayed: 2 })
    })

    test('Should reject with userId is required error when no user is given', async () => {
      await expect(
        notificationClient.replay(referenceNumber, TRACE_ID, undefined)
      ).rejects.toThrow('userId is required to replay notifications')
    })

    test('Should throw an error with status and statusText when the request fails', async () => {
      answerWith(() =>
        refuses(statusCodes.internalServerError, 'Internal Server Error')
      )

      await expect(
        notificationClient.replay(referenceNumber, TRACE_ID, USER_ID)
      ).rejects.toMatchObject({
        message: 'Failed to replay outbox events',
        status: statusCodes.internalServerError,
        statusText: 'Internal Server Error'
      })
    })
  })

  describe('getOutboxEvents', () => {
    test('Should send GET request to /notifications/{ref}/outbox-events and return events', async () => {
      const referenceNumber = 'DRAFT.IMP.2026.abc123'
      const responseBody = [{ aggregateVersion: 1 }, { aggregateVersion: 2 }]
      answerWith(() => servesJson(responseBody))

      const result = await notificationClient.getOutboxEvents(
        referenceNumber,
        TRACE_ID
      )

      expect(calls()).toEqual([
        {
          method: 'GET',
          url: `${BACKEND}/notifications/${referenceNumber}/outbox-events`
        }
      ])
      expect(headerOf(0, TRACING_HEADER)).toBe(TRACE_ID)
      expect(result).toEqual(responseBody)
    })

    test('Should throw an error when the request fails', async () => {
      answerWith(() =>
        refuses(statusCodes.internalServerError, 'Internal Server Error')
      )

      await expect(
        notificationClient.getOutboxEvents('DRAFT.IMP.2026.abc123', TRACE_ID)
      ).rejects.toMatchObject({
        message: 'Failed to get outbox events',
        status: statusCodes.internalServerError,
        statusText: 'Internal Server Error'
      })
    })
  })

  describe('a backend answer that is not ok', () => {
    test('Should log a refusal, a 404, as one warn line with the status, backend, status text and notification reference', async () => {
      answerWith(() => refuses(statusCodes.notFound, 'Not Found'))

      await expect(
        notificationClient.getOutboxEvents('GBN-AG-26-ABC123', TRACE_ID)
      ).rejects.toMatchObject({ status: statusCodes.notFound })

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

    test('Should log a failure, a 500, as one error line with the status, backend, status text, references and operator', async () => {
      answerWith(() =>
        refuses(statusCodes.internalServerError, 'Internal Server Error')
      )

      await expect(
        notificationClient.delete(
          ['GBN-AG-26-ABC123', 'GBN-AG-26-DEF456'],
          TRACE_ID,
          USER_ID
        )
      ).rejects.toMatchObject({ status: statusCodes.internalServerError })

      expect(ecsLog.lines()).toEqual([
        notOkAnswerLine({
          level: 'error',
          message: 'Failed to delete notifications',
          status: statusCodes.internalServerError,
          user: { id: USER_ID },
          tenantMessage:
            'backend animals-backend, statusText Internal Server Error, referenceNumbers GBN-AG-26-ABC123,GBN-AG-26-DEF456'
        })
      ])
    })
  })
})
