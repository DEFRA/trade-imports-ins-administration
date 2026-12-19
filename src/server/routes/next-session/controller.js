import { getTraceId } from '@defra/hapi-tracing'

import { config } from '#/config/config.js'
import { authClient } from '#/server/common/clients/auth-client.js'
import { createLogger } from '#/server/common/helpers/logging/logger.js'
import {
  eventFields,
  tenantFields
} from '#/server/common/helpers/logging/log-fields.js'
import { urlUnder } from '#/server/common/helpers/url-under.js'

const logger = createLogger()

const forwardedPrefixOf = (request) => {
  const forwardedPrefix = request.headers['x-forwarded-prefix']
  if (forwardedPrefix === undefined) {
    return ''
  }
  if (/^(\/[A-Za-z0-9._~-]+)+$/.test(forwardedPrefix)) {
    return forwardedPrefix
  }
  const longestPrefixLogged = 64
  logger.warn(
    {
      ...eventFields({ reason: 'forwarded-prefix-refused' }),
      ...tenantFields({
        forwardedPrefix: forwardedPrefix.slice(0, longestPrefixLogged)
      })
    },
    'Forwarded prefix is not a path, left out of the return path'
  )
  return ''
}

const signInUrlFor = (request) => {
  const returnPath = `${forwardedPrefixOf(request)}${request.path}${request.url.search}`
  return urlUnder(
    config.get('insPublic.baseUrl'),
    `/auth/next/sign-in?${new URLSearchParams({ returnPath })}`
  )
}

const sendToSignIn = (request, h, reason) => {
  logger.info(
    eventFields({ reason }),
    'No live session, sending the browser to sign in'
  )
  return h.redirect(signInUrlFor(request))
}

export const nextSessionController = {
  options: {
    auth: false,
    state: { parse: true, failAction: 'ignore' }
  },
  async handler(request, h) {
    const sessionToken = request.state['__Host-ins-session']
    if (!sessionToken) {
      return sendToSignIn(request, h, 'no-session-cookie')
    }

    const checked = await authClient.checkSession(
      getTraceId() ?? '',
      sessionToken,
      request.headers
    )
    if (!checked.isLive) {
      return sendToSignIn(request, h, checked.refusalCode)
    }

    const { displayName, organisationId, organisationName, roles, lastSeenAt } =
      checked.session
    return h
      .view('next-session/index', {
        pageTitle: 'Your session',
        heading: 'Your session',
        displayName,
        organisationId,
        organisationName,
        roles,
        lastSeenAt
      })
      .header('cache-control', 'no-store')
  }
}
