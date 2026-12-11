import { config } from '#/config/config.js'
import { urlUnder } from '../helpers/url-under.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

const tradeImportsAnimalsBackendUrl = config.get(
  'tradeImportsAnimalsBackendApi.baseUrl'
)
const tracingHeader = config.get('tracing.header')
const adminSecret = config.get('tradeImportsAnimalsAdminSecret')
const BACKEND = 'animals-backend'
const ADMIN_SECRET_HEADER = 'Trade-Imports-Animals-Admin-Secret'

export const notificationClient = {
  /**
   * Retrieves a page of notification reference numbers from the backend
   * (ReferenceNumberPageResponse: { content, page, size, numberOfElements,
   * totalElements, totalPages }). `page` is 0-based to match the backend.
   */
  async getAllReferenceNumbers(traceId, { page = 0 } = {}) {
    const url = new URL(
      urlUnder(
        tradeImportsAnimalsBackendUrl,
        `/notifications/reference-numbers`
      )
    )
    url.searchParams.set('page', page)

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        [tracingHeader]: traceId
      }
    })

    logAndThrowWhenRefused(response, {
      doing: 'Failed to get all notification reference numbers',
      backend: BACKEND,
      traceId
    })

    return response.json()
  },

  /**
   * Retrieves all outbox events for a notification reference number
   */
  async getOutboxEvents(referenceNumber, traceId) {
    const response = await fetch(
      urlUnder(
        tradeImportsAnimalsBackendUrl,
        `/notifications/${encodeURIComponent(referenceNumber)}/outbox-events`
      ),
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId
        }
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to get outbox events',
      backend: BACKEND,
      traceId,
      referenceNumbers: [referenceNumber]
    })

    return response.json()
  },

  /**
   * Re-publishes all outbox events for a notification to SNS FIFO in aggregate version order.
   * The backend is authoritative — the outbox is read-only and no data is mutated.
   */
  async replay(referenceNumber, traceId, userId) {
    if (!userId) {
      throw new Error('userId is required to replay notifications')
    }

    const response = await fetch(
      urlUnder(
        tradeImportsAnimalsBackendUrl,
        `/notifications/${encodeURIComponent(referenceNumber)}/replay`
      ),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId,
          'User-Id': userId,
          [ADMIN_SECRET_HEADER]: adminSecret
        }
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to replay outbox events',
      backend: BACKEND,
      traceId,
      referenceNumbers: [referenceNumber]
    })

    return response.json()
  },

  /**
   * Deletes notifications from the backend by reference numbers
   */
  async delete(referenceNumbers, traceId, userId) {
    if (!userId) {
      throw new Error('userId is required to delete notifications')
    }

    const response = await fetch(
      urlUnder(tradeImportsAnimalsBackendUrl, `/notifications`),
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId,
          'User-Id': userId,
          [ADMIN_SECRET_HEADER]: adminSecret
        },
        body: JSON.stringify(referenceNumbers)
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to delete notifications',
      backend: BACKEND,
      traceId,
      referenceNumbers
    })
  },

  /**
   * Deletes every notification from the backend, returning how many went
   * (DeleteAllResponse: { notificationsDeleted })
   */
  async deleteAll(traceId, userId) {
    if (!userId) {
      throw new Error('userId is required to delete notifications')
    }

    const response = await fetch(
      urlUnder(tradeImportsAnimalsBackendUrl, `/notifications/all`),
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId,
          'User-Id': userId,
          [ADMIN_SECRET_HEADER]: adminSecret
        }
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to delete all notifications',
      backend: BACKEND,
      traceId
    })

    return response.json()
  }
}
