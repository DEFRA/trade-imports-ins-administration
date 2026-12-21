import { config } from '#/config/config.js'
import { urlUnder } from '../helpers/url-under.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

/**
 * @typedef {object} JourneyBackend
 * @property {string} baseUrl - the backend's base URL
 * @property {string} adminSecretHeader - the header the admin secret is sent in
 * @property {string} adminSecret - the admin secret
 * @property {string} backend - the backend's name in log lines
 */

/**
 * Throws when no user id is known for a call that changes notifications.
 *
 * @param {string | undefined} userId - the operator's user id
 * @param {string} doing - what the call does, such as 'delete notifications'
 * @throws {Error} when `userId` is empty
 */
export const requireUserId = (userId, doing) => {
  if (!userId) {
    throw new Error(`userId is required to ${doing}`)
  }
}

/**
 * The headers of a call that changes a journey backend's notifications: the
 * trace id, the operator's user id and the admin secret.
 *
 * @param {JourneyBackend} journeyBackend - the backend called
 * @param {string} traceId - the request's trace id
 * @param {string} userId - the operator's user id
 * @returns {Record<string, string>}
 */
export const adminCallHeaders = (journeyBackend, traceId, userId) => ({
  'Content-Type': 'application/json',
  [config.get('tracing.header')]: traceId,
  'User-Id': userId,
  [journeyBackend.adminSecretHeader]: journeyBackend.adminSecret
})

/**
 * Builds a client that lists and deletes a journey backend's notifications.
 *
 * @param {JourneyBackend} journeyBackend - the backend called
 */
export const journeyNotificationsClient = (journeyBackend) => ({
  /**
   * Gets one page of notification reference numbers, counting pages from 0.
   *
   * @param {string} traceId - the request's trace id
   * @param {{page?: number}} [options]
   * @returns {Promise<{content: string[], page: number, size: number, numberOfElements: number, totalElements: number, totalPages: number}>}
   * @throws {Error} carrying the status, when the backend refuses the call
   */
  async getAllReferenceNumbers(traceId, { page = 0 } = {}) {
    const url = new URL(
      urlUnder(journeyBackend.baseUrl, '/notifications/reference-numbers')
    )
    url.searchParams.set('page', page)

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        [config.get('tracing.header')]: traceId
      }
    })

    logAndThrowWhenRefused(response, {
      doing: 'Failed to get all notification reference numbers',
      backend: journeyBackend.backend
    })

    return response.json()
  },

  /**
   * Deletes the notifications with the reference numbers given.
   *
   * @param {string[]} referenceNumbers - the notifications to delete
   * @param {string} traceId - the request's trace id
   * @param {string} userId - the operator's user id
   * @throws {Error} without a user id, or carrying the status when the backend refuses the call
   */
  async delete(referenceNumbers, traceId, userId) {
    requireUserId(userId, 'delete notifications')

    const response = await fetch(
      urlUnder(journeyBackend.baseUrl, '/notifications'),
      {
        method: 'DELETE',
        headers: adminCallHeaders(journeyBackend, traceId, userId),
        body: JSON.stringify(referenceNumbers)
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to delete notifications',
      backend: journeyBackend.backend,
      referenceNumbers,
      userId
    })
  },

  /**
   * Deletes every notification.
   *
   * @param {string} traceId - the request's trace id
   * @param {string} userId - the operator's user id
   * @returns {Promise<{notificationsDeleted: number}>}
   * @throws {Error} without a user id, or carrying the status when the backend refuses the call
   */
  async deleteAll(traceId, userId) {
    requireUserId(userId, 'delete notifications')

    const response = await fetch(
      urlUnder(journeyBackend.baseUrl, '/notifications/all'),
      {
        method: 'DELETE',
        headers: adminCallHeaders(journeyBackend, traceId, userId)
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to delete all notifications',
      backend: journeyBackend.backend,
      userId
    })

    return response.json()
  }
})
