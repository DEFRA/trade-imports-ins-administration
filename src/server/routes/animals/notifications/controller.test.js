import { statusCodes } from '#/server/common/constants/status-codes.js'
import {
  refuses,
  servesJson,
  useBackendAnswers
} from '#/test-helpers/backend-answers.js'
import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'
import {
  ecsLine,
  ecsRequestFields,
  recordCdpCheckedLines
} from '#/test-helpers/ecs-log-lines.js'

const REDIRECT = 302
const REFERENCE_NUMBERS_URL =
  'http://localhost:8085/notifications/reference-numbers'
const NOTIFICATIONS_URL = 'http://localhost:8085/notifications'

describe('#notificationsController', () => {
  const { answerWith, calls, payloadOf } = useBackendAnswers()
  const ecsLog = recordCdpCheckedLines()
  const running = useAuthDisabledServer()

  const pageOf = (content, overrides = {}) => ({
    content,
    page: 0,
    size: 25,
    numberOfElements: content.length,
    totalElements: content.length,
    totalPages: content.length > 0 ? 1 : 0,
    ...overrides
  })

  const backendServing = (page) => answerWith(() => servesJson(page))

  describe('GET /animals/notifications', () => {
    test('Should render the reference numbers with the controls for deleting them', async () => {
      backendServing(pageOf(['GBN-AG-26-ABC123']))

      const { result, statusCode } = await running.server.inject({
        method: 'GET',
        url: '/animals/notifications'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(expect.stringContaining('Notifications |'))
      expect(result).toEqual(expect.stringContaining('GBN-AG-26-ABC123'))
      expect(result).toEqual(expect.stringContaining('id="select-all"'))
      expect(result).toEqual(
        expect.stringContaining('class="notification-checkbox"')
      )
      expect(result).toEqual(
        expect.stringContaining('value="GBN-AG-26-ABC123"')
      )
      expect(result).toEqual(expect.stringContaining('id="delete-btn"'))
      expect(result).toEqual(expect.stringContaining('id="delete-error"'))
      expect(result).toEqual(expect.stringContaining('id="delete-dialog"'))
      expect(result).toEqual(expect.stringContaining('id="success-banner"'))
      expect(result).toEqual(expect.stringContaining('id="error-banner"'))
      expect(result).toEqual(
        expect.stringContaining('id="manual-reference-input"')
      )
      expect(result).toEqual(expect.stringContaining('id="manual-delete-btn"'))
    })

    test('Should caption the page with the service this is, and tell the delete dialog the notifications route the browser deletes against', async () => {
      backendServing(pageOf(['GBN-AG-26-ABC123']))

      const { result } = await running.server.inject({
        method: 'GET',
        url: '/animals/notifications'
      })

      expect(result).toEqual(
        expect.stringContaining(
          'data-testid="app-heading-caption">trade-imports-ins-administration'
        )
      )
      expect(result).toEqual(
        expect.stringContaining(
          'data-notifications-path="/animals/notifications"'
        )
      )
    })

    test('Should leave every control on the page enabled', async () => {
      backendServing(pageOf(['GBN-AG-26-ABC123']))

      const { result } = await running.server.inject({
        method: 'GET',
        url: '/animals/notifications'
      })

      expect(result).not.toEqual(expect.stringContaining('disabled'))
    })

    test('Should ask the backend for the first page when no page is requested', async () => {
      backendServing(pageOf([]))

      await running.server.inject({
        method: 'GET',
        url: '/animals/notifications'
      })

      expect(calls()).toEqual([
        { method: 'GET', url: `${REFERENCE_NUMBERS_URL}?page=0` }
      ])
    })

    test('Should ask the backend for page 2 when page 3 is requested, as the backend counts from zero', async () => {
      backendServing(
        pageOf(['GBN-AG-26-XYZ'], {
          page: 2,
          totalElements: 60,
          totalPages: 3
        })
      )

      await running.server.inject({
        method: 'GET',
        url: '/animals/notifications?page=3'
      })

      expect(calls()).toEqual([
        { method: 'GET', url: `${REFERENCE_NUMBERS_URL}?page=2` }
      ])
    })

    test.each([['?page=0'], ['?page=-3'], ['?page=abc'], ['?page=']])(
      'Should ask the backend for the first page when the requested page is %s',
      async (queryString) => {
        backendServing(pageOf([]))

        await running.server.inject({
          method: 'GET',
          url: `/animals/notifications${queryString}`
        })

        expect(calls()).toEqual([
          { method: 'GET', url: `${REFERENCE_NUMBERS_URL}?page=0` }
        ])
      }
    )

    test('Should render pagination with pages counted from one when there is more than one page', async () => {
      backendServing(
        pageOf(['GBN-AG-26-ABC123'], {
          page: 1,
          totalElements: 60,
          totalPages: 3
        })
      )

      const { result } = await running.server.inject({
        method: 'GET',
        url: '/animals/notifications?page=2'
      })

      expect(result).toEqual(expect.stringContaining('govuk-pagination'))
      expect(result).toEqual(
        expect.stringContaining('href="/animals/notifications"')
      )
      expect(result).toEqual(
        expect.stringContaining('href="/animals/notifications?page=3"')
      )
    })

    test('Should render no pagination when there is one page', async () => {
      backendServing(pageOf(['GBN-AG-26-ABC123']))

      const { result } = await running.server.inject({
        method: 'GET',
        url: '/animals/notifications'
      })

      expect(result).not.toEqual(expect.stringContaining('govuk-pagination'))
    })

    test('Should redirect to the first page when the requested page is past the last one', async () => {
      backendServing(pageOf([], { page: 99, totalElements: 60, totalPages: 3 }))

      const { statusCode, headers } = await running.server.inject({
        method: 'GET',
        url: '/animals/notifications?page=100'
      })

      expect(statusCode).toBe(REDIRECT)
      expect(headers.location).toBe('/animals/notifications')
    })

    test('Should render the empty state, keeping the manual delete and the banners, when there are no notifications', async () => {
      backendServing(pageOf([]))

      const { result, statusCode } = await running.server.inject({
        method: 'GET',
        url: '/animals/notifications'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(
        expect.stringContaining('There are no notifications.')
      )
      expect(result).not.toEqual(expect.stringContaining('id="select-all"'))
      expect(result).not.toEqual(expect.stringContaining('id="delete-btn"'))
      expect(result).toEqual(
        expect.stringContaining('id="manual-reference-input"')
      )
      expect(result).toEqual(expect.stringContaining('id="manual-delete-btn"'))
      expect(result).toEqual(expect.stringContaining('id="delete-dialog"'))
      expect(result).toEqual(expect.stringContaining('id="success-banner"'))
      expect(result).toEqual(expect.stringContaining('id="error-banner"'))
      expect(result).not.toEqual(expect.stringContaining('id="delete-all-btn"'))
    })

    test('Should offer the delete-all control, gated behind a typed confirmation, when there are notifications', async () => {
      backendServing(pageOf(['GBN-AG-26-ABC123']))

      const { result } = await running.server.inject({
        method: 'GET',
        url: '/animals/notifications'
      })

      expect(result).toEqual(expect.stringContaining('id="delete-all-btn"'))
      expect(result).toEqual(expect.stringContaining('id="delete-all-dialog"'))
      expect(result).toEqual(
        expect.stringContaining('Type DELETEALL to confirm')
      )
    })

    test('Should answer 500 when the backend refuses the list call', async () => {
      answerWith(() => refuses(503, 'Service Unavailable'))

      const { statusCode } = await running.server.inject({
        method: 'GET',
        url: '/animals/notifications'
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
    })
  })

  describe('DELETE /animals/notifications', () => {
    test('Should ask the backend to delete the references given, and answer 204', async () => {
      answerWith(() => servesJson({}))

      const { statusCode } = await running.server.inject({
        method: 'DELETE',
        url: '/animals/notifications',
        headers: { 'Content-Type': 'application/json' },
        payload: JSON.stringify(['GBN-AG-26-ABC123', 'GBN-AG-26-DEF456'])
      })

      expect(statusCode).toBe(statusCodes.noContent)
      expect(calls()).toEqual([{ method: 'DELETE', url: NOTIFICATIONS_URL }])
      expect(await payloadOf(0)).toEqual([
        'GBN-AG-26-ABC123',
        'GBN-AG-26-DEF456'
      ])
    })

    test.each([
      ['null', JSON.stringify(null)],
      ['an empty list', JSON.stringify([])],
      [
        'a list holding values that are not references',
        JSON.stringify([123, true])
      ]
    ])(
      'Should answer 400, and reach the backend for no delete, when the payload is %s',
      async (_payloadDescription, payload) => {
        answerWith(() => servesJson({}))

        const { statusCode } = await running.server.inject({
          method: 'DELETE',
          url: '/animals/notifications',
          headers: { 'Content-Type': 'application/json' },
          payload
        })

        expect(statusCode).toBe(statusCodes.badRequest)
        expect(calls()).toEqual([])
      }
    )

    test('Should answer 500 when the backend refuses the delete', async () => {
      answerWith(() => refuses(503, 'Service Unavailable'))

      const { statusCode } = await running.server.inject({
        method: 'DELETE',
        url: '/animals/notifications',
        headers: { 'Content-Type': 'application/json' },
        payload: JSON.stringify(['GBN-AG-26-ABC123'])
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
    })
  })

  describe('DELETE /animals/notifications/all', () => {
    test('Should ask the backend to clear every notification, and answer with how many went', async () => {
      answerWith(() => servesJson({ notificationsDeleted: 4231 }))

      const { statusCode, result } = await running.server.inject({
        method: 'DELETE',
        url: '/animals/notifications/all'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual({ notificationsDeleted: 4231 })
      expect(calls()).toEqual([
        { method: 'DELETE', url: `${NOTIFICATIONS_URL}/all` }
      ])
    })

    test('Should log how many notifications went, in tenant.message, and the operator as user.id', async () => {
      answerWith(() => servesJson({ notificationsDeleted: 4231 }))

      await running.server.inject({
        method: 'DELETE',
        url: '/animals/notifications/all'
      })

      expect(
        ecsLog.linesWithMessage('Deleted every animal notification')
      ).toEqual([
        ecsLine({
          level: 'info',
          message: 'Deleted every animal notification',
          fields: {
            url: { path: '/animals/notifications/all' },
            ...ecsRequestFields('DELETE'),
            user: { id: 'test-user-id' },
            tenant: { message: 'notificationsDeleted 4231' }
          }
        })
      ])
    })

    test('Should answer with zero when the backend had nothing to clear', async () => {
      answerWith(() => servesJson({ notificationsDeleted: 0 }))

      const { statusCode, result } = await running.server.inject({
        method: 'DELETE',
        url: '/animals/notifications/all'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual({ notificationsDeleted: 0 })
    })

    test('Should answer 500 when the backend refuses the clear', async () => {
      answerWith(() => refuses(401, 'Unauthorized'))

      const { statusCode } = await running.server.inject({
        method: 'DELETE',
        url: '/animals/notifications/all'
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
    })
  })
})
