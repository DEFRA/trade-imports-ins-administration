import { config } from '#/config/config.js'
import { statusCodes } from '../constants/status-codes.js'
import { createLogger } from '../helpers/logging/logger.js'
import { eventFields, tenantFields } from '../helpers/logging/log-fields.js'
import { urlUnder } from '../helpers/url-under.js'
import { logAndThrowWhenRefused } from './log-and-throw-when-refused.js'

const logger = createLogger()

const AUTH_BACKEND = 'auth'

const unansweredCheckFields = (err, timeoutMs) => {
  const timedOut = err.name === 'TimeoutError'
  return {
    ...eventFields({ reason: timedOut ? 'no-answer-in-time' : 'unreachable' }),
    ...tenantFields({
      backend: AUTH_BACKEND,
      timeoutMs: timedOut ? timeoutMs : undefined
    })
  }
}

const passedOnHeadersOf = (browserHeaders) => {
  const browserHeadersPassedOn = [
    ['sec-fetch-site', 'Ins-Browser-Fetch-Site'],
    ['sec-fetch-mode', 'Ins-Browser-Fetch-Mode'],
    ['sec-fetch-dest', 'Ins-Browser-Fetch-Dest'],
    ['accept', 'Ins-Browser-Accept']
  ]
  return Object.fromEntries(
    browserHeadersPassedOn
      .filter(([browserHeader]) => browserHeaders[browserHeader] !== undefined)
      .map(([browserHeader, passedOnHeader]) => [
        passedOnHeader,
        browserHeaders[browserHeader]
      ])
  )
}

export const authClient = {
  /**
   * Asks the INS auth service whether a session cookie's value names a live
   * session, passing on the browser's Sec-Fetch-Site, Sec-Fetch-Mode,
   * Sec-Fetch-Dest and Accept headers.
   *
   * @param {string} traceId - the request's trace id
   * @param {string} sessionToken - the session cookie's sealed value
   * @param {Record<string, string | undefined>} browserHeaders - the browser's request headers
   * @returns {Promise<{isLive: true, session: {displayName: string, organisationId: string, organisationName: string, roles: string[], lastSeenAt: string}} | {isLive: false, refusalCode: string}>}
   * @throws {Error} when the auth service does not answer within `tradeImportsAuthApi.timeoutMs`, cannot be reached, or answers other than 200 or 401
   */
  async checkSession(traceId, sessionToken, browserHeaders) {
    const timeoutMs = config.get('tradeImportsAuthApi.timeoutMs')
    let response
    try {
      response = await fetch(
        urlUnder(config.get('tradeImportsAuthApi.baseUrl'), '/sessions/checks'),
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
      logger.error(
        { err, ...unansweredCheckFields(err, timeoutMs) },
        'Failed to check a session'
      )
      throw err
    }

    if (response.status === statusCodes.unauthorized) {
      const problem = await response.json()
      return { isLive: false, refusalCode: problem.code }
    }
    logAndThrowWhenRefused(response, {
      doing: 'Failed to check a session',
      backend: AUTH_BACKEND
    })
    return { isLive: true, session: await response.json() }
  }
}
