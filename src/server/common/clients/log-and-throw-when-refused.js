import { createLogger } from '../helpers/logging/logger.js'

const logger = createLogger()

/**
 * Logs one line and throws when a backend refused the call, carrying the status
 * on the error so a route can answer with its own.
 *
 * @param {Response} response - the backend's answer
 * @param {{doing: string, backend: string, traceId: string, referenceNumbers?: string[]}} call
 */
export const logAndThrowWhenRefused = (response, call) => {
  if (response.ok) {
    return
  }

  logger.error(
    {
      backend: call.backend,
      traceId: call.traceId,
      status: response.status,
      statusText: response.statusText,
      referenceNumbers: call.referenceNumbers
    },
    call.doing
  )

  const error = new Error(call.doing)
  error.status = response.status
  error.statusText = response.statusText
  throw error
}
