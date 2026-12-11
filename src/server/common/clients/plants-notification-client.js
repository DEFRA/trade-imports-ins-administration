import { config } from '#/config/config.js'
import { urlUnder } from '../helpers/url-under.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

const plantsBackendUrl = config.get('tradeImportsPlantsBackendApi.baseUrl')
const tracingHeader = config.get('tracing.header')
const adminSecret = config.get('tradeImportsPlantsAdminSecret')
const BACKEND = 'plants-backend'
const ADMIN_SECRET_HEADER = 'Trade-Imports-Plants-Admin-Secret'

export const plantsNotificationClient = {
  /**
   * Retrieves a page of notification reference numbers from the backend
   * (ReferenceNumberPageResponse: { content, page, size, numberOfElements,
   * totalElements, totalPages }). `page` is 0-based to match the backend.
   */
  async getAllReferenceNumbers(traceId, { page = 0 } = {}) {
    const url = new URL(
      urlUnder(plantsBackendUrl, `/notifications/reference-numbers`)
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
      doing: 'Failed to get all plant notification reference numbers',
      backend: BACKEND,
      traceId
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

    const response = await fetch(urlUnder(plantsBackendUrl, `/notifications`), {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        [tracingHeader]: traceId,
        'User-Id': userId,
        [ADMIN_SECRET_HEADER]: adminSecret
      },
      body: JSON.stringify(referenceNumbers)
    })

    logAndThrowWhenRefused(response, {
      doing: 'Failed to delete plant notifications',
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
      urlUnder(plantsBackendUrl, `/notifications/all`),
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
      doing: 'Failed to delete all plant notifications',
      backend: BACKEND,
      traceId
    })

    return response.json()
  }
}
