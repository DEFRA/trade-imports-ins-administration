import { generateKeyPairSync } from 'node:crypto'
import Jwt from '@hapi/jwt'
import { vi } from 'vitest'

import { useAuthEnabledServer } from '#/test-helpers/use-auth-enabled-server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { mockOidcConfig } from '#/test-helpers/mock-oidc-config.js'
import {
  ecsError,
  ecsLine,
  ecsRequestFields,
  recordCdpCheckedLines
} from '#/test-helpers/ecs-log-lines.js'

const wreckGetMock = vi.hoisted(() => vi.fn())

vi.mock('@hapi/wreck', () => ({
  default: { get: wreckGetMock }
}))

const servedKeyPair = generateKeyPairSync('rsa', { modulusLength: 2048 })
const signingKeyPair = generateKeyPairSync('rsa', { modulusLength: 2048 })

const keySetThatDoesNotVerifyTheToken = () => ({
  keys: [servedKeyPair.publicKey.export({ format: 'jwk' })]
})

const tokenSignedWithAnotherKey = () =>
  Jwt.token.generate(
    { sub: 'CRN123' },
    {
      key: signingKeyPair.privateKey.export({ type: 'pkcs8', format: 'pem' }),
      algorithm: 'RS256'
    },
    { ttlSec: 60 }
  )

const defraIdAuth = (token) => ({
  strategy: 'defra-id',
  credentials: {
    profile: {
      sessionId: 'signin-oidc-session',
      crn: 'CRN123',
      organisationId: 'org-1'
    },
    token,
    refreshToken: 'mock-refresh-token'
  }
})

describe('#authController', () => {
  beforeEach(() => {
    wreckGetMock.mockImplementation(async (url) => ({
      payload:
        url === mockOidcConfig.jwks_uri
          ? keySetThatDoesNotVerifyTheToken()
          : mockOidcConfig
    }))
  })

  const running = useAuthEnabledServer()
  const ecsLog = recordCdpCheckedLines()
  test('GET /auth/sign-in-oidc renders unauthorised when token verification fails', async () => {
    const { statusCode, payload, headers } = await running.server.inject({
      method: 'GET',
      url: '/auth/sign-in-oidc',
      auth: defraIdAuth(tokenSignedWithAnotherKey())
    })

    expect(statusCode).toBe(statusCodes.ok)
    expect(payload).toContain('Sorry, we are unable to sign you in')
    expect(headers['set-cookie'] ?? []).not.toContainEqual(
      expect.stringContaining('sid=')
    )
  })

  test('GET /auth/sign-in-oidc writes one error line with the verification error when token verification fails', async () => {
    await running.server.inject({
      method: 'GET',
      url: '/auth/sign-in-oidc',
      auth: defraIdAuth(tokenSignedWithAnotherKey())
    })

    expect(
      ecsLog.linesWithMessage(
        'Token verification failed for /auth/sign-in-oidc'
      )
    ).toEqual([
      ecsLine({
        level: 'error',
        message: 'Token verification failed for /auth/sign-in-oidc',
        fields: {
          url: { path: '/auth/sign-in-oidc' },
          ...ecsRequestFields(),
          error: ecsError(new Error('Invalid token signature'))
        }
      })
    ])
  })

  test('GET /auth/sign-in-oidc writes one error line with the Bell error, and the state nowhere in it, when Bell cannot authenticate the callback', async () => {
    const oauthState = 'csrf-state-value-abc123'

    const { payload } = await running.server.inject({
      method: 'GET',
      url: `/auth/sign-in-oidc?code=a-code&state=${oauthState}&refresh=1`
    })

    const lines = ecsLog.linesWithMessage(
      'Bell auth failed for /auth/sign-in-oidc'
    )
    expect(payload).toContain('Sorry, we are unable to sign you in')
    expect(lines).toEqual([
      ecsLine({
        level: 'error',
        message: 'Bell auth failed for /auth/sign-in-oidc',
        fields: {
          url: { path: '/auth/sign-in-oidc' },
          ...ecsRequestFields(),
          error: ecsError(new Error('Missing defra-id request token cookie'))
        }
      })
    ])
    expect(JSON.stringify(lines)).not.toContain(oauthState)
  })
})
