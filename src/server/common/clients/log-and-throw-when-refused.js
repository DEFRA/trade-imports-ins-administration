import { createLogger } from '../helpers/logging/logger.js'

const logger = createLogger()

const referenceNumbersNamed = (referenceNumbers) =>
  referenceNumbers ? `, referenceNumbers ${referenceNumbers.join(' ')}` : ''

/**
 * Logs one line and throws when a backend refused the call, carrying the status
 * on the error so a route can answer with its own. The line names the backend
 * and any reference numbers in its message, and the status in
 * `http.response.status_code`.
 *
 * @param {Response} response - the backend's answer
 * @param {{doing: string, backend: string, referenceNumbers?: string[]}} call
 */
export const logAndThrowWhenRefused = (response, call) => {
  if (response.ok) {
    return
  }

  logger.error(
    { http: { response: { status_code: response.status } } },
    `${call.doing}: backend ${call.backend} answered ${response.status} ${response.statusText}${referenceNumbersNamed(call.referenceNumbers)}`
  )

  const error = new Error(call.doing)
  error.status = response.status
  error.statusText = response.statusText
  throw error
}
