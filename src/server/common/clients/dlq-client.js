import { config } from '#/config/config.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

const dynamicsGatewayUrl = config.get('dynamicsGatewayApi.baseUrl')
const tracingHeader = config.get('tracing.header')
const adminSecret = config.get('tradeImportsAnimalsAdminSecret')
const adminSecretHeader = 'Trade-Imports-Animals-Admin-Secret'

const BACKEND = 'dynamics-gateway'
const DLQ_PATH = '/dlq/notifications'

export const dlqClient = {
  /**
   * @param {string} traceId - sent to the gateway as the trace header
   * @param {{limit?: number}} [options]
   * @returns {Promise<object>} the page of DLQ messages and the queue's
   *   approximate depth
   * @throws {Error} carrying the gateway's status when it refuses
   */
  async list(traceId, { limit = 10 } = {}) {
    const url = new URL(`${dynamicsGatewayUrl}${DLQ_PATH}`)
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
   * @param {string} traceId - sent to the gateway as the trace header
   * @returns {Promise<void>} resolves once the gateway has accepted the request
   * @throws {Error} carrying the gateway's status when it refuses
   */
  async replayAll(traceId) {
    const response = await fetch(
      `${dynamicsGatewayUrl}${DLQ_PATH}/replay-all`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId,
          [adminSecretHeader]: adminSecret
        }
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to start DLQ replay-all',
      backend: BACKEND
    })
  },

  /**
   * @param {string} traceId - sent to the gateway as the trace header
   * @returns {Promise<void>} resolves once the gateway has accepted the request
   * @throws {Error} carrying the gateway's status when it refuses
   */
  async deleteAll(traceId) {
    const response = await fetch(
      `${dynamicsGatewayUrl}${DLQ_PATH}/delete-all`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [tracingHeader]: traceId,
          [adminSecretHeader]: adminSecret
        }
      }
    )

    logAndThrowWhenRefused(response, {
      doing: 'Failed to start DLQ delete-all',
      backend: BACKEND
    })
  }
}
