import { vi } from 'vitest'

import { statusCodes } from '#/server/common/constants/status-codes.js'
import { notificationClient } from './notification-client.js'

const mockLoggerError = vi.fn()

vi.mock('../helpers/logging/logger.js', () => ({
  createLogger: () => ({
    info: vi.fn(),
    error: (...args) => mockLoggerError(...args)
  })
}))

vi.mock('../../../config/config.js', () => ({
  config: {
    get: vi.fn((key) => {
      if (key === 'tradeImportsAnimalsBackendApi.baseUrl') {
        return 'http://mock-backend'
      }

      if (key === 'tracing.header') {
        return 'x-trace-id'
      }

      if (key === 'tradeImportsAnimalsAdminSecret') {
        return 'test-admin-secret'
      }

      return undefined
    })
  }
}))

describe('#notificationClient', () => {
  const traceId = 'trace-123'
  let originalFetch

  beforeEach(() => {
    originalFetch = global.fetch
    global.fetch = vi.fn()
    mockLoggerError.mockClear()
  })

  afterEach(() => {
    global.fetch = originalFetch
    vi.restoreAllMocks()
  })

  describe('getAllReferenceNumbers', () => {
    describe('When getAllReferenceNumbers is called successfully', () => {
      test('Should send GET request with default page=0 and return ReferenceNumberPageResponse', async () => {
        const responseBody = {
          content: ['GBN-AG-26-ABC123', 'GBN-AG-26-DEF456'],
          page: 0,
          size: 25,
          numberOfElements: 2,
          totalElements: 2,
          totalPages: 1
        }

        fetch.mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue(responseBody)
        })

        const result = await notificationClient.getAllReferenceNumbers(traceId)

        expect(fetch).toHaveBeenCalledTimes(1)
        expect(fetch).toHaveBeenCalledWith(
          'http://mock-backend/notifications/reference-numbers?page=0',
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'x-trace-id': traceId
            }
          }
        )

        expect(result).toEqual(responseBody)
      })

      test('Should send GET request with custom page param', async () => {
        const responseBody = {
          content: [],
          page: 2,
          size: 25,
          numberOfElements: 0,
          totalElements: 60,
          totalPages: 3
        }

        fetch.mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue(responseBody)
        })

        const result = await notificationClient.getAllReferenceNumbers(
          traceId,
          { page: 2 }
        )

        expect(fetch).toHaveBeenCalledWith(
          'http://mock-backend/notifications/reference-numbers?page=2',
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'x-trace-id': traceId
            }
          }
        )
        expect(result).toEqual(responseBody)
      })
    })

    describe('When getAllReferenceNumbers request fails', () => {
      test('Should throw an error when getAllReferenceNumbers request fails', async () => {
        fetch.mockResolvedValueOnce({
          ok: false,
          status: statusCodes.internalServerError,
          statusText: 'Internal Server Error'
        })

        await expect(
          notificationClient.getAllReferenceNumbers(traceId)
        ).rejects.toMatchObject({
          message: 'Failed to get all notification reference numbers',
          status: statusCodes.internalServerError,
          statusText: 'Internal Server Error'
        })

        expect(mockLoggerError).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('delete', () => {
    describe('When delete is called successfully', () => {
      test('Should send DELETE request to /notifications with reference numbers', async () => {
        fetch.mockResolvedValueOnce({ ok: true })

        const userId = 'user-abc-123'
        await notificationClient.delete(
          ['GBN-AG-26-ABC123', 'GBN-AG-26-DEF456'],
          traceId,
          userId
        )

        expect(fetch).toHaveBeenCalledTimes(1)
        expect(fetch).toHaveBeenCalledWith(
          'http://mock-backend/notifications',
          {
            method: 'DELETE',
            headers: {
              'Content-Type': 'application/json',
              'x-trace-id': traceId,
              'User-Id': userId,
              'Trade-Imports-Animals-Admin-Secret': 'test-admin-secret'
            },
            body: JSON.stringify(['GBN-AG-26-ABC123', 'GBN-AG-26-DEF456'])
          }
        )
      })
    })

    describe('When userId is not provided', () => {
      test('Should reject with userId is required error', async () => {
        await expect(notificationClient.delete([], traceId)).rejects.toThrow(
          'userId is required to delete notifications'
        )
      })
    })

    describe('When delete request fails', () => {
      test('Should throw an error when delete request fails', async () => {
        fetch.mockResolvedValueOnce({
          ok: false,
          status: statusCodes.internalServerError,
          statusText: 'Internal Server Error'
        })

        const userId = 'user-abc-123'
        await expect(
          notificationClient.delete(['GBN-AG-26-ABC123'], traceId, userId)
        ).rejects.toMatchObject({
          message: 'Failed to delete notifications',
          status: statusCodes.internalServerError,
          statusText: 'Internal Server Error'
        })

        expect(mockLoggerError).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('deleteAll', () => {
    const userId = 'user-abc-123'

    describe('When deleteAll is called successfully', () => {
      test('Should send DELETE request to /notifications/all and return how many went', async () => {
        fetch.mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue({ notificationsDeleted: 4231 })
        })

        const result = await notificationClient.deleteAll(traceId, userId)

        expect(fetch).toHaveBeenCalledTimes(1)
        expect(fetch).toHaveBeenCalledWith(
          'http://mock-backend/notifications/all',
          {
            method: 'DELETE',
            headers: {
              'Content-Type': 'application/json',
              'x-trace-id': traceId,
              'User-Id': userId,
              'Trade-Imports-Animals-Admin-Secret': 'test-admin-secret'
            }
          }
        )
        expect(result).toEqual({ notificationsDeleted: 4231 })
      })
    })

    describe('When userId is not provided', () => {
      test('Should reject with userId is required error', async () => {
        await expect(notificationClient.deleteAll(traceId)).rejects.toThrow(
          'userId is required to delete notifications'
        )

        expect(fetch).not.toHaveBeenCalled()
      })
    })

    describe('When deleteAll request fails', () => {
      test('Should throw an error carrying the status', async () => {
        fetch.mockResolvedValueOnce({
          ok: false,
          status: statusCodes.unauthorized,
          statusText: 'Unauthorized'
        })

        await expect(
          notificationClient.deleteAll(traceId, userId)
        ).rejects.toMatchObject({
          message: 'Failed to delete all notifications',
          status: statusCodes.unauthorized,
          statusText: 'Unauthorized'
        })

        expect(mockLoggerError).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('replay', () => {
    const referenceNumber = 'GBN-AG-26-ABC123'
    const userId = 'user-abc-123'

    describe('When replay is called successfully', () => {
      test('Should send POST request to /notifications/{ref}/replay and return response body', async () => {
        const responseBody = { eventsReplayed: 2 }
        fetch.mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue(responseBody)
        })

        const result = await notificationClient.replay(
          referenceNumber,
          traceId,
          userId
        )

        expect(fetch).toHaveBeenCalledTimes(1)
        expect(fetch).toHaveBeenCalledWith(
          `http://mock-backend/notifications/${referenceNumber}/replay`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-trace-id': traceId,
              'User-Id': userId,
              'Trade-Imports-Animals-Admin-Secret': 'test-admin-secret'
            }
          }
        )
        expect(result).toEqual(responseBody)
      })
    })

    describe('When userId is not provided', () => {
      test('Should reject with userId is required error', async () => {
        await expect(
          notificationClient.replay(referenceNumber, traceId, undefined)
        ).rejects.toThrow('userId is required to replay notifications')
      })
    })

    describe('When replay request fails', () => {
      test('Should throw an error with status and statusText', async () => {
        fetch.mockResolvedValueOnce({
          ok: false,
          status: statusCodes.internalServerError,
          statusText: 'Internal Server Error'
        })

        await expect(
          notificationClient.replay(referenceNumber, traceId, userId)
        ).rejects.toMatchObject({
          message: 'Failed to replay outbox events',
          status: statusCodes.internalServerError,
          statusText: 'Internal Server Error'
        })

        expect(mockLoggerError).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('getOutboxEvents', () => {
    describe('When getOutboxEvents is called successfully', () => {
      test('Should send GET request to /notifications/{ref}/outbox-events and return events', async () => {
        const referenceNumber = 'DRAFT.IMP.2026.abc123'
        const responseBody = [
          {
            aggregateVersion: 1,
            eventType: 'uk.gov.defra.imports.notification.NotificationSubmitted'
          },
          {
            aggregateVersion: 2,
            eventType: 'uk.gov.defra.imports.notification.NotificationSubmitted'
          }
        ]

        fetch.mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue(responseBody)
        })

        const result = await notificationClient.getOutboxEvents(
          referenceNumber,
          traceId
        )

        expect(fetch).toHaveBeenCalledTimes(1)
        expect(fetch).toHaveBeenCalledWith(
          `http://mock-backend/notifications/${referenceNumber}/outbox-events`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'x-trace-id': traceId
            }
          }
        )
        expect(result).toEqual(responseBody)
      })
    })

    describe('When getOutboxEvents request fails', () => {
      test('Should throw an error when getOutboxEvents request fails', async () => {
        fetch.mockResolvedValueOnce({
          ok: false,
          status: statusCodes.internalServerError,
          statusText: 'Internal Server Error'
        })

        await expect(
          notificationClient.getOutboxEvents('DRAFT.IMP.2026.abc123', traceId)
        ).rejects.toMatchObject({
          message: 'Failed to get outbox events',
          status: statusCodes.internalServerError,
          statusText: 'Internal Server Error'
        })

        expect(mockLoggerError).toHaveBeenCalledTimes(1)
      })
    })
  })
})
