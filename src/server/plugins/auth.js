import Jwt from '@hapi/jwt'

import { getOidcConfigWithRetry } from '#/auth/get-oidc-config-with-retry.js'
import { refreshTokens } from '#/auth/refresh-tokens.js'
import { safeRedirectPath } from '#/auth/safe-redirect-path.js'
import { config } from '#/config/config.js'

const CLOCK_SKEW_TOLERANCE_SECONDS = 60

export const authPlugin = {
  plugin: {
    name: 'auth-plugin',
    register: async (server) => {
      const oidcConfig = await getOidcConfigWithRetry(server.logger)

      server.auth.strategy('defra-id', 'bell', getBellOptions(oidcConfig))
      server.auth.strategy('session', 'cookie', getCookieOptions())
      server.auth.default('session')
    }
  }
}

function getBellOptions(oidcConfig) {
  return {
    provider: {
      name: 'defra-id',
      protocol: 'oauth2',
      useParamsAuth: true,
      auth: oidcConfig.authorization_endpoint,
      token: oidcConfig.token_endpoint,
      scope: ['openid', 'offline_access', config.get('defraId.clientId')],
      profile: function (credentials, _params, _get) {
        const payload = Jwt.token.decode(credentials.token).decoded.payload

        credentials.profile = {
          ...payload,
          crn: payload.contactId,
          name: `${payload.firstName} ${payload.lastName}`,
          organisationId: payload.currentRelationshipId
        }
      }
    },
    clientId: config.get('defraId.clientId'),
    clientSecret: config.get('defraId.clientSecret'),
    password: config.get('session.cookie.password'),
    isSecure: config.get('isProduction'),
    // Strict can stop the nonce cookie reaching the OIDC callback, which is a
    // top-level navigation, leaving Bell with isAuthenticated: false.
    isSameSite: config.get('session.cookie.sameSite'),
    location: function (request) {
      if (request.query.redirect) {
        request.yar.set('redirect', safeRedirectPath(request.query.redirect))
      }

      return config.get('defraId.redirectUrl')
    },
    providerParams: function (request) {
      const params = {
        serviceId: config.get('defraId.serviceId'),
        p: config.get('defraId.policy'),
        response_mode: 'query'
      }

      if (request.path === '/auth/organisation') {
        params.forceReselection = true
        if (request.query.organisationId) {
          params.relationshipId = request.query.organisationId
        }
      }

      return params
    }
  }
}

function getCookieOptions() {
  return {
    cookie: {
      name: config.get('auth.cookieName'),
      password: config.get('session.cookie.password'),
      path: '/',
      isSecure: config.get('isProduction')
    },
    redirectTo: function (request) {
      return `/auth/sign-in?redirect=${request.url.pathname}${request.url.search}`
    },
    validate: async function (request, session) {
      const userSession = await request.server.app.cache.get(session.sessionId)

      if (!userSession) {
        return { isValid: false }
      }

      try {
        const decoded = Jwt.token.decode(userSession.token)
        Jwt.token.verifyTime(decoded, {
          timeSkewSec: CLOCK_SKEW_TOLERANCE_SECONDS
        })
      } catch (error) {
        if (!config.get('defraId.refreshTokens')) {
          return { isValid: false }
        }
        request.logger.info(
          { err: error, crn: userSession.crn },
          'Sign-in token has expired, refreshing it'
        )
        const { access_token: token, refresh_token: refreshToken } =
          await refreshTokens(userSession.refreshToken)
        userSession.token = token
        userSession.refreshToken = refreshToken
        await request.server.app.cache.set(session.sessionId, userSession)
      }

      return { isValid: true, credentials: userSession }
    }
  }
}

export { getBellOptions, getCookieOptions }
