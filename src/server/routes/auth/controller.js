import { getSignOutUrl } from '#/auth/get-sign-out-url.js'
import { validateState } from '#/auth/state.js'
import { verifyToken } from '#/auth/verify-token.js'
import { getPermissions } from '#/auth/get-permissions.js'
import { safeRedirectPath } from '#/auth/safe-redirect-path.js'

export const authController = {
  signin: {
    handler: async function (request, h) {
      return h.redirect('/')
    }
  },
  signinOidc: {
    handler: async function (request, h) {
      if (!request.auth.isAuthenticated) {
        request.logger?.error(
          { err: request.auth.error },
          'Bell auth failed for /auth/sign-in-oidc'
        )
        return h.view('auth/unauthorised')
      }

      const { profile, token, refreshToken } = request.auth.credentials
      try {
        await verifyToken(token)
      } catch (err) {
        request.logger?.error(
          { err },
          'Token verification failed for /auth/sign-in-oidc'
        )
        return h.view('auth/unauthorised')
      }

      const { role, scope } = await getPermissions(
        profile.crn,
        profile.organisationId,
        token
      )

      await request.server.app.cache.set(profile.sessionId, {
        isAuthenticated: true,
        ...profile,
        role,
        scope,
        token,
        refreshToken
      })

      request.cookieAuth.set({ sessionId: profile.sessionId })

      const redirect = request.yar.get('redirect') ?? '/'
      request.yar.clear('redirect')
      const safeRedirect = safeRedirectPath(redirect)
      return h.redirect(safeRedirect)
    }
  },
  signout: {
    handler: async function (request, h) {
      if (!request.auth.isAuthenticated) {
        return h.redirect('/')
      }
      const signOutUrl = await getSignOutUrl(
        request,
        request.auth.credentials.token
      )
      return h.redirect(signOutUrl)
    }
  },
  signoutOidc: {
    handler: async function (request, h) {
      if (request.auth.isAuthenticated) {
        if (request.query?.state) {
          validateState(request, request.query.state)
        }
        if (request.auth.credentials?.sessionId) {
          await request.server.app.cache.drop(
            request.auth.credentials.sessionId
          )
        }
        request.cookieAuth.clear()

        return h.redirect(
          await getSignOutUrl(request, request.auth.credentials.token)
        )
      }

      return h.redirect(await getSignOutUrl(request, null))
    }
  },
  organisation: {
    handler: async function (request, h) {
      const redirect = request.yar.get('redirect') ?? '/'
      request.yar.clear('redirect')
      const safeRedirect = safeRedirectPath(redirect)
      return h.redirect(safeRedirect)
    }
  }
}
