import { config } from '#/config/config.js'
import { urlUnder } from '../helpers/url-under.js'
import { ANIMALS_ADMIN_SECRET_HEADER } from './animals-admin-secret-header.js'
import {
  adminCallHeaders,
  journeyNotificationsClient,
  requireUserId
} from './journey-notifications-client.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

const animalsBackend = {
  baseUrl: config.get('tradeImportsAnimalsBackendApi.baseUrl'),
  adminSecretHeader: ANIMALS_ADMIN_SECRET_HEADER,
  adminSecret: config.get('tradeImportsAnimalsAdminSecret'),
  backend: 'animals-backend'
}

export const notificationClient = {
  ...journeyNotificationsClient(animalsBackend),

  /**
   * Gets every outbox event of one notification.
   *
   * @param {string} referenceNumber - the notification's reference number
   * @param {string} traceId - the request's trace id
   * @returns {Promise<object[]>}
   * @throws {Error} carrying the status, when the backend refuses the call
   */
  async getOutboxEvents(referenceNumber, traceId) {
    const response = await fetch(
      urlUnder(
        animalsBackend.baseUrl,
        `/notifications/${encodeURIComponent(referenceNumber)}/outbox-events`
      ),
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          [config.get('tracing.header')]: traceId
        }
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to get outbox events',
      backend: animalsBackend.backend,
      referenceNumbers: [referenceNumber]
    })

    return response.json()
  },

  /**
   * Asks the animals backend to publish a notification's outbox events again.
   *
   * @param {string} referenceNumber - the notification's reference number
   * @param {string} traceId - the request's trace id
   * @param {string} userId - the operator's user id
   * @returns {Promise<{eventsReplayed: number}>}
   * @throws {Error} without a user id, or carrying the status when the backend refuses the call
   */
  async replay(referenceNumber, traceId, userId) {
    requireUserId(userId, 'replay notifications')

    const response = await fetch(
      urlUnder(
        animalsBackend.baseUrl,
        `/notifications/${encodeURIComponent(referenceNumber)}/replay`
      ),
      {
        method: 'POST',
        headers: adminCallHeaders(animalsBackend, traceId, userId)
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to replay outbox events',
      backend: animalsBackend.backend,
      referenceNumbers: [referenceNumber],
      userId
    })

    return response.json()
  }
}
