import { createLogger } from '../helpers/logging/logger.js'
import {
  responseStatusFields,
  tenantFields
} from '../helpers/logging/log-fields.js'

const logger = createLogger()

/**
 * Logs one line and throws when a backend did not accept the call, carrying
 * the status on the error so a route can answer with its own. The line is at
 * warn when the backend refused the call (a status below 500) and at error when
 * the backend failed (a status of 500 or above).
 *
 * @param {Response} response - the backend's answer
 * @param {{doing: string, backend: string, referenceNumbers?: string[]}} call
 */
export const logAndThrowWhenRefused = (response, call) => {
  if (response.ok) {
    return
  }

  const FIRST_SERVER_FAILURE_STATUS = 500
  const level = response.status < FIRST_SERVER_FAILURE_STATUS ? 'warn' : 'error'
  logger[level](
    {
      ...responseStatusFields(response.status),
      ...tenantFields({
        backend: call.backend,
        statusText: response.statusText,
        referenceNumbers: call.referenceNumbers
      })
    },
    call.doing
  )

  const error = new Error(call.doing)
  error.status = response.status
  error.statusText = response.statusText
  throw error
}
