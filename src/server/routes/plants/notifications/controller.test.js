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
const PLANTS_BACKEND = 'http://localhost:8091'
const PAGE_SIZE = 25

const pageOf = (referenceNumbers, { page = 0, totalPages = 1 } = {}) => ({
  content: referenceNumbers,
  page,
  size: PAGE_SIZE,
  numberOfElements: referenceNumbers.length,
  totalElements: referenceNumbers.length,
  totalPages
})

describe('#plantsNotificationsController', () => {
  let server
  const { answerWith, calls, payloadOf } = useBackendAnswers()

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  const backendServing = (page) => answerWith(() => servesJson(page))

  describe('GET /plants/notifications', () => {
    test('Should render the plant reference numbers with the controls for deleting them', async () => {
      backendServing(pageOf(['26-ABC123']))

      const { result, statusCode } = await server.inject({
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

    test('Should tell the delete dialog the plants notifications route the browser deletes against', async () => {
      backendServing(pageOf(['26-ABC123']))

      const { result } = await server.inject({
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
      backendServing(pageOf(['26-ABC123'], { page: 2, totalPages: 3 }))

      await server.inject({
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
      answerWith(() =>
        servesJson({
          content: [],
          page: 9,
          size: PAGE_SIZE,
          numberOfElements: 0,
          totalElements: 3,
          totalPages: 1
        })
      )

      const { statusCode, headers } = await server.inject({
        method: 'GET',
        url: '/plants/notifications?page=10'
      })

      expect(statusCode).toBe(REDIRECT)
      expect(headers.location).toBe('/plants/notifications')
    })

    test('Should render the empty state when there are no plant notifications', async () => {
      backendServing(pageOf([], { totalPages: 0 }))

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/plants/notifications'
      })

      expect(statusCode).toBe(statusCodes.ok)
      expect(result).toEqual(
        expect.stringContaining('There are no notifications.')
      )
      expect(result).toEqual(expect.stringContaining('id="manual-delete-btn"'))
    })

    test('Should answer 500 when the plants backend refuses the list call', async () => {
      answerWith(() => refuses(503, 'Service Unavailable'))

      const { statusCode } = await server.inject({
        method: 'GET',
        url: '/plants/notifications'
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
    })
  })

  describe('DELETE /plants/notifications', () => {
    test('Should ask the plants backend to delete the references given, and answer 204', async () => {
      answerWith(() => servesJson({}))

      const { statusCode } = await server.inject({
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
        answerWith(() => servesJson({}))

        const { statusCode } = await server.inject({
          method: 'DELETE',
          url: '/plants/notifications',
          payload
        })

        expect(statusCode).toBe(statusCodes.badRequest)
        expect(calls()).toEqual([])
      }
    )

    test('Should answer 500 when the plants backend refuses the delete', async () => {
      answerWith(() => refuses(404, 'Not Found'))

      const { statusCode } = await server.inject({
        method: 'DELETE',
        url: '/plants/notifications',
        payload: ['26-MISSING']
      })

      expect(statusCode).toBe(statusCodes.internalServerError)
    })
  })
})
