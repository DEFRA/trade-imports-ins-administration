import { config } from '#/config/config.js'
import { urlUnder } from '../helpers/url-under.js'
import { ANIMALS_ADMIN_SECRET_HEADER } from './animals-admin-secret-header.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

const dynamicsGatewayUrl = config.get('dynamicsGatewayApi.baseUrl')
const tracingHeader = config.get('tracing.header')
const adminSecret = config.get('tradeImportsAnimalsAdminSecret')
const BACKEND = 'dynamics-gateway'
const DLQ_PATH = '/dlq/notifications'

export const dlqClient = {
  /**
   * Gets a page of DLQ messages and the queue's approximate depth, sending no
   * admin secret.
   *
   * @param {string} traceId - the request's trace id
   * @param {{limit?: number}} [options]
   * @returns {Promise<{messages: object[], approximate_count: number}>}
   * @throws {Error} carrying the status, when the gateway refuses the call
   */
  async list(traceId, { limit = 10 } = {}) {
    const url = new URL(urlUnder(dynamicsGatewayUrl, DLQ_PATH))
    url.searchParams.set('limit', limit)

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        [tracingHeader]: traceId
      }
    })

    logAndThrowWhenRefused(response, {
      doing: 'Failed to list DLQ messages',
      backend: BACKEND
    })

    return response.json()
  },

  /**
   * Asks the dynamics gateway to start moving every DLQ message back onto its
   * source queue, sending the admin secret.
   *
   * @param {string} traceId - the request's trace id
   * @throws {Error} carrying the status, when the gateway refuses the call
   */
  async replayAll(traceId) {
    const response = await fetch(
      urlUnder(dynamicsGatewayUrl, `${DLQ_PATH}/replay-all`),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId,
          [ANIMALS_ADMIN_SECRET_HEADER]: adminSecret
        }
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to start DLQ replay-all',
      backend: BACKEND
    })
  },

  /**
   * Asks the dynamics gateway to start emptying the DLQ, sending the admin
   * secret.
   *
   * @param {string} traceId - the request's trace id
   * @throws {Error} carrying the status, when the gateway refuses the call
   */
  async deleteAll(traceId) {
    const response = await fetch(
      urlUnder(dynamicsGatewayUrl, `${DLQ_PATH}/delete-all`),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId,
          [ANIMALS_ADMIN_SECRET_HEADER]: adminSecret
        }
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to start DLQ delete-all',
      backend: BACKEND
    })
  }
}
