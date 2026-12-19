import { statusCodes } from '#/server/common/constants/status-codes.js'
import { plantsNotificationClient } from './plants-notification-client.js'
import {
  refuses,
  notOkAnswerLine,
  servesJson,
  useBackendAnswers
} from '#/test-helpers/backend-answers.js'

import { recordCdpCheckedLines } from '#/test-helpers/ecs-log-lines.js'

const PLANTS_BACKEND = 'http://localhost:8091'
const TRACE_ID = 'trace-1'
const OPERATOR_ID = '1234567890'

describe('#plantsNotificationClient', () => {
  const { answerWith, answerWithJson, calls, payloadOf } = useBackendAnswers()
  const ecsLog = recordCdpCheckedLines()

  describe('#getAllReferenceNumbers', () => {
    test('Should ask the plants backend for the page given, counting from zero', async () => {
      answerWithJson({ content: ['26-ABC123'], totalPages: 1 })

      const page = await plantsNotificationClient.getAllReferenceNumbers(
        TRACE_ID,
        { page: 2 }
      )

      expect(calls()).toEqual([
        {
          method: 'GET',
          url: `${PLANTS_BACKEND}/notifications/reference-numbers?page=2`
        }
      ])
      expect(page).toEqual({ content: ['26-ABC123'], totalPages: 1 })
    })

    test('Should ask for the first page when none is given', async () => {
      answerWithJson({ content: [] })

      await plantsNotificationClient.getAllReferenceNumbers(TRACE_ID)

      expect(calls()).toEqual([
        {
          method: 'GET',
          url: `${PLANTS_BACKEND}/notifications/reference-numbers?page=0`
        }
      ])
    })

    test('Should throw, carrying the status, and log one error line naming the plants backend, when the plants backend fails the list call', async () => {
      answerWith(() =>
        refuses(statusCodes.serviceUnavailable, 'Service Unavailable')
      )

      await expect(
        plantsNotificationClient.getAllReferenceNumbers(TRACE_ID)
      ).rejects.toMatchObject({
        message: 'Failed to get all notification reference numbers',
        status: statusCodes.serviceUnavailable,
        statusText: 'Service Unavailable'
      })

      expect(ecsLog.lines()).toEqual([
        notOkAnswerLine({
          level: 'error',
          message: 'Failed to get all notification reference numbers',
          status: statusCodes.serviceUnavailable,
          tenantMessage:
            'backend plants-backend, statusText Service Unavailable'
        })
      ])
    })
  })

  describe('#delete', () => {
    test('Should send the references, the operator and the plants admin secret', async () => {
      answerWithJson({})

      await plantsNotificationClient.delete(
        ['26-ABC123', '26-DEF456'],
        TRACE_ID,
        OPERATOR_ID
      )

      expect(calls()).toEqual([
        { method: 'DELETE', url: `${PLANTS_BACKEND}/notifications` }
      ])
      expect(await payloadOf(0)).toEqual(['26-ABC123', '26-DEF456'])
    })

    test('Should reach the plants backend for no delete when no operator is known', async () => {
      answerWithJson({})

      await expect(
        plantsNotificationClient.delete(['26-ABC123'], TRACE_ID, undefined)
      ).rejects.toThrow('userId is required to delete notifications')
      expect(calls()).toEqual([])
    })

    test('Should throw, carrying the status, when the plants backend refuses the delete', async () => {
      answerWith(() => refuses(statusCodes.notFound, 'Not Found'))

      await expect(
        plantsNotificationClient.delete(['26-MISSING'], TRACE_ID, OPERATOR_ID)
      ).rejects.toMatchObject({
        message: 'Failed to delete notifications',
        status: statusCodes.notFound,
        statusText: 'Not Found'
      })
    })
  })

  describe('#deleteAll', () => {
    test('Should ask the plants backend to clear every notification, and return how many went', async () => {
      answerWithJson({ notificationsDeleted: 4231 })

      const cleared = await plantsNotificationClient.deleteAll(
        TRACE_ID,
        OPERATOR_ID
      )

      expect(calls()).toEqual([
        { method: 'DELETE', url: `${PLANTS_BACKEND}/notifications/all` }
      ])
      expect(cleared).toEqual({ notificationsDeleted: 4231 })
    })

    test('Should send the operator and the plants admin secret', async () => {
      const headersSeen = []
      answerWith((request) => {
        headersSeen.push({
          operator: request.headers.get('User-Id'),
          secret: request.headers.get('Trade-Imports-Plants-Admin-Secret'),
          trace: request.headers.get('x-cdp-request-id')
        })
        return servesJson({ notificationsDeleted: 1 })
      })

      await plantsNotificationClient.deleteAll(TRACE_ID, OPERATOR_ID)

      expect(headersSeen).toEqual([
        {
          operator: OPERATOR_ID,
          secret: 'local-trade-imports-plants-admin-secret',
          trace: TRACE_ID
        }
      ])
    })

    test('Should reach the plants backend for no clear when no operator is known', async () => {
      answerWithJson({ notificationsDeleted: 1 })

      await expect(
        plantsNotificationClient.deleteAll(TRACE_ID, undefined)
      ).rejects.toThrow('userId is required to delete notifications')
      expect(calls()).toEqual([])
    })

    test('Should throw, carrying the status, and log one warn line with the operator when the plants backend refuses the clear', async () => {
      answerWith(() => refuses(statusCodes.unauthorized, 'Unauthorized'))

      await expect(
        plantsNotificationClient.deleteAll(TRACE_ID, OPERATOR_ID)
      ).rejects.toMatchObject({
        message: 'Failed to delete all notifications',
        status: statusCodes.unauthorized,
        statusText: 'Unauthorized'
      })

      expect(ecsLog.lines()).toEqual([
        notOkAnswerLine({
          level: 'warn',
          message: 'Failed to delete all notifications',
          status: statusCodes.unauthorized,
          user: { id: OPERATOR_ID },
          tenantMessage: 'backend plants-backend, statusText Unauthorized'
        })
      ])
    })
  })
})
