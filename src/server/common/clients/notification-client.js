import { config } from '#/config/config.js'
import { createLogger } from '../helpers/logging/logger.js'

const tradeImportsAnimalsBackendUrl = config.get(
  'tradeImportsAnimalsBackendApi.baseUrl'
)
const tracingHeader = config.get('tracing.header')
const adminSecret = config.get('tradeImportsAnimalsAdminSecret')
const logger = createLogger()

export const notificationClient = {
  /**
   * Retrieves a page of notification reference numbers from the backend
   * (ReferenceNumberPageResponse: { content, page, size, numberOfElements,
   * totalElements, totalPages }). `page` is 0-based to match the backend.
   */
  async getAllReferenceNumbers(_request, traceId, { page = 0 } = {}) {
    const url = new URL(
      `${tradeImportsAnimalsBackendUrl}/notifications/reference-numbers`
    )
    url.searchParams.set('page', page)

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        [tracingHeader]: traceId
      }
    })

    if (!response.ok) {
      const message = 'Failed to get all notification reference numbers'
      const error = new Error(message)
      error.status = response.status
      error.statusText = response.statusText
      logger.error(`${message}: ${response.status} ${response.statusText}`)
      throw error
    }

    return response.json()
  },

  /**
   * Retrieves all outbox events for a notification reference number
   */
  async getOutboxEvents(referenceNumber, traceId) {
    const response = await fetch(
      `${tradeImportsAnimalsBackendUrl}/notifications/${encodeURIComponent(referenceNumber)}/outbox-events`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId
        }
      }
    )

    if (!response.ok) {
      const message = 'Failed to get outbox events'
      const error = new Error(message)
      error.status = response.status
      error.statusText = response.statusText
      logger.error(`${message}: ${response.status} ${response.statusText}`)
      throw error
    }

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
      `${tradeImportsAnimalsBackendUrl}/notifications/${encodeURIComponent(referenceNumber)}/replay`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId,
          'User-Id': userId,
          'Trade-Imports-Animals-Admin-Secret': adminSecret
        }
      }
    )

    if (!response.ok) {
      const message = 'Failed to replay outbox events'
      const error = new Error(message)
      error.status = response.status
      error.statusText = response.statusText
      logger.error(`${message}: ${response.status} ${response.statusText}`)
      throw error
    }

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
      `${tradeImportsAnimalsBackendUrl}/notifications`,
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId,
          'User-Id': userId,
          'Trade-Imports-Animals-Admin-Secret': adminSecret
        },
        body: JSON.stringify(referenceNumbers)
      }
    )

    if (!response.ok) {
      const message = 'Failed to delete notifications'
      const error = new Error(message)
      error.status = response.status
      error.statusText = response.statusText
      logger.error(`${message}: ${response.status} ${response.statusText}`)
      throw error
    }
  }
}
