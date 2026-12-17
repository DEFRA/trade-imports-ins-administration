import { statusCodes } from '#/server/common/constants/status-codes.js'
import {
  referenceNumberPage,
  refuses,
  useBackendAnswers
} from '#/test-helpers/backend-answers.js'
import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'
import {
  ecsLine,
  ecsRequestFields,
  recordCdpCheckedLines
} from '#/test-helpers/ecs-log-lines.js'

const PLANTS_BACKEND = 'http://localhost:8091'

describe('#plantsNotificationsController', () => {
  const { answerWith, answerWithJson, calls, payloadOf } = useBackendAnswers()
  const ecsLog = recordCdpCheckedLines()
  const running = useAuthDisabledServer()

  describe('GET /plants/notifications', () => {
    test('Should render the plant reference numbers with the controls for deleting them', async () => {
      answerWithJson(referenceNumberPage(['26-ABC123']))

      const { result, statusCode } = await running.server.inject({
        method: 'GET',
        url: '/plants/notifications'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(expect.stringContaining('Plant notifications |'))
      expect(result).toEqual(expect.stringContaining('26-ABC123'))
      expect(result).toEqual(
        expect.stringContaining('class="notification-checkbox"')
      )
      expect(result).toEqual(expect.stringContaining('id="delete-dialog"'))
    })

    test('Should offer the delete-all control, gated behind a typed confirmation, when there are plant notifications', async () => {
      answerWithJson(referenceNumberPage(['26-ABC123']))

      const { result } = await running.server.inject({
        method: 'GET',
        url: '/plants/notifications'
      })

      expect(result).toEqual(expect.stringContaining('id="delete-all-btn"'))
      expect(result).toEqual(expect.stringContaining('id="delete-all-dialog"'))
      expect(result).toEqual(
        expect.stringContaining('Type DELETEALL to confirm')
      )
    })

    test('Should tell the delete dialog the plants notifications route the browser deletes against', async () => {
      answerWithJson(referenceNumberPage(['26-ABC123']))

      const { result } = await running.server.inject({
        method: 'GET',
        url: '/plants/notifications'
      })

      expect(result).toEqual(
        expect.stringContaining(
          'data-notifications-path="/plants/notifications"'
        )
      )
    })

    test('Should ask the plants backend for page 2 when page 3 is requested, as the backend counts from zero', async () => {
      answerWithJson(
        referenceNumberPage(['26-ABC123'], { page: 2, totalPages: 3 })
      )

      await running.server.inject({
        method: 'GET',
        url: '/plants/notifications?page=3'
      })

      expect(calls()).toEqual([
        {
          method: 'GET',
          url: `${PLANTS_BACKEND}/notifications/reference-numbers?page=2`
        }
      ])
    })

    test('Should redirect to the first page when the requested page is past the last one', async () => {
      answerWithJson(
        referenceNumberPage([], { page: 9, totalElements: 3, totalPages: 1 })
      )

      const { statusCode, headers } = await running.server.inject({
        method: 'GET',
        url: '/plants/notifications?page=10'
      })

      expect(statusCode).toBe(statusCodes.redirectFound)
      expect(headers.location).toBe('/plants/notifications')
    })

    test('Should render the empty state when there are no plant notifications', async () => {
      answerWithJson(referenceNumberPage([]))

      const { result, statusCode } = await running.server.inject({
        method: 'GET',
        url: '/plants/notifications'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(
        expect.stringContaining('There are no notifications.')
      )
      expect(result).toEqual(expect.stringContaining('id="manual-delete-btn"'))
    })

    test('Should not offer the delete-all control when there are no plant notifications', async () => {
      answerWithJson(referenceNumberPage([]))

      const { result } = await running.server.inject({
        method: 'GET',
        url: '/plants/notifications'
      })

      expect(result).not.toEqual(expect.stringContaining('id="delete-all-btn"'))
    })

    test('Should answer 500 when the plants backend refuses the list call', async () => {
      answerWith(() =>
        refuses(statusCodes.serviceUnavailable, 'Service Unavailable')
      )

      const { statusCode } = await running.server.inject({
        method: 'GET',
        url: '/plants/notifications'
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
    })
  })

  describe('DELETE /plants/notifications', () => {
    test('Should ask the plants backend to delete the references given, and answer 204', async () => {
      answerWithJson({})

      const { statusCode } = await running.server.inject({
        method: 'DELETE',
        url: '/plants/notifications',
        payload: ['26-ABC123', '26-DEF456']
      })

      expect(statusCode).toBe(statusCodes.noContent)
      expect(calls()).toEqual([
        { method: 'DELETE', url: `${PLANTS_BACKEND}/notifications` }
      ])
      expect(await payloadOf(0)).toEqual(['26-ABC123', '26-DEF456'])
    })

    test.each([
      ['an empty list', []],
      ['a list holding something that is not a reference number', ['26-A', 7]],
      ['an object', { referenceNumbers: ['26-A'] }]
    ])(
      'Should reach the plants backend for no delete, and answer 400, given %s',
      async (_description, payload) => {
        answerWithJson({})

        const { statusCode } = await running.server.inject({
          method: 'DELETE',
          url: '/plants/notifications',
          payload
        })

        expect(statusCode).toBe(statusCodes.badRequest)
        expect(calls()).toEqual([])
      }
    )

    test('Should answer 500 when the plants backend refuses the delete', async () => {
      answerWith(() => refuses(statusCodes.notFound, 'Not Found'))

      const { statusCode } = await running.server.inject({
        method: 'DELETE',
        url: '/plants/notifications',
        payload: ['26-MISSING']
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
    })
  })

  describe('DELETE /plants/notifications/all', () => {
    test('Should ask the plants backend to clear every notification, and answer with how many went', async () => {
      answerWithJson({ notificationsDeleted: 4231 })

      const { statusCode, result } = await running.server.inject({
        method: 'DELETE',
        url: '/plants/notifications/all'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual({ notificationsDeleted: 4231 })
      expect(calls()).toEqual([
        { method: 'DELETE', url: `${PLANTS_BACKEND}/notifications/all` }
      ])
    })

    test('Should log how many notifications went, in tenant.message, and the operator as user.id', async () => {
      answerWithJson({ notificationsDeleted: 4231 })

      await running.server.inject({
        method: 'DELETE',
        url: '/plants/notifications/all'
      })

      expect(
        ecsLog.linesWithMessage('Deleted every plant notification')
      ).toEqual([
        ecsLine({
          level: 'info',
          message: 'Deleted every plant notification',
          fields: {
            url: { path: '/plants/notifications/all' },
            ...ecsRequestFields('DELETE'),
            user: { id: 'test-user-id' },
            tenant: { message: 'notificationsDeleted 4231' }
          }
        })
      ])
    })

    test('Should answer with zero when the plants backend had nothing to clear', async () => {
      answerWithJson({ notificationsDeleted: 0 })

      const { statusCode, result } = await running.server.inject({
        method: 'DELETE',
        url: '/plants/notifications/all'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual({ notificationsDeleted: 0 })
    })

    test('Should answer 500 when the plants backend refuses the clear', async () => {
      answerWith(() => refuses(statusCodes.unauthorized, 'Unauthorized'))

      const { statusCode } = await running.server.inject({
        method: 'DELETE',
        url: '/plants/notifications/all'
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
    })
  })
})
