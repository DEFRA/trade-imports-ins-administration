import { createLogger } from '../helpers/logging/logger.js'
import {
  responseStatusFields,
  tenantFields
} from '../helpers/logging/log-fields.js'

const logger = createLogger()

/**
 * @param {Response} response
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
