import { config } from '#/config/config.js'
import { statusCodes } from '../constants/status-codes.js'
import { createLogger } from '../helpers/logging/logger.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

const logger = createLogger()
const BACKEND = 'auth'

const browserHeadersPassedOn = [
  ['sec-fetch-site', 'Ins-Browser-Fetch-Site'],
  ['sec-fetch-mode', 'Ins-Browser-Fetch-Mode'],
  ['sec-fetch-dest', 'Ins-Browser-Fetch-Dest'],
  ['accept', 'Ins-Browser-Accept']
]

const passedOnHeadersOf = (browserHeaders) =>
  Object.fromEntries(
    browserHeadersPassedOn
      .filter(([browserHeader]) => browserHeaders[browserHeader] !== undefined)
      .map(([browserHeader, passedOnHeader]) => [
        passedOnHeader,
        browserHeaders[browserHeader]
      ])
  )

export const authClient = {
  /**
   * Asks the INS auth service whether a session cookie's value names a live
   * session, passing on the browser's fetch metadata and Accept headers so it
   * can tell the user's own page load.
   *
   * @param {string} traceId - the request's trace id
   * @param {string} sessionToken - the session cookie's sealed value
   * @param {Record<string, string | undefined>} browserHeaders - the browser's request headers
   * @returns {Promise<{isLive: true, session: {displayName: string, organisationId: string, organisationName: string, roles: string[], lastSeenAt: string}} | {isLive: false, refusalCode: string}>}
   */
  async checkSession(traceId, sessionToken, browserHeaders) {
    const timeoutMs = config.get('tradeImportsAuthApi.timeoutMs')
    let response
    try {
      response = await fetch(
        `${config.get('tradeImportsAuthApi.baseUrl').replace(/\/$/, '')}/sessions/checks`,
        {
          method: 'POST',
          headers: {
            [config.get('tracing.header')]: traceId,
            'Ins-Session-Token': sessionToken,
            ...passedOnHeadersOf(browserHeaders)
          },
          signal: AbortSignal.timeout(timeoutMs)
        }
      )
    } catch (err) {
      const why =
        err.name === 'TimeoutError'
          ? `no answer within ${timeoutMs} ms`
          : 'the auth service could not be reached'
      logger.error(
        { err, backend: BACKEND, traceId },
        `Failed to check a session: ${why}`
      )
      throw err
    }

    if (response.status === statusCodes.unauthorized) {
      const problem = await response.json()
      return { isLive: false, refusalCode: problem.code }
    }
    logAndThrowWhenRefused(response, {
      doing: 'Failed to check a session',
      backend: BACKEND,
      traceId
    })
    return { isLive: true, session: await response.json() }
  }
}
