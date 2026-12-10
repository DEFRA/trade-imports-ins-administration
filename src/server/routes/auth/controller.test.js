import { generateKeyPairSync } from 'node:crypto'
import Jwt from '@hapi/jwt'
import { vi } from 'vitest'

import { useAuthEnabledServer } from '#/test-helpers/use-auth-enabled-server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { mockOidcConfig } from '#/test-helpers/mock-oidc-config.js'
import {
  ECS_PLATFORM_FIELDS,
  ecsRequestFields,
  recordEcsLogLines
} from '#/test-helpers/ecs-log-lines.js'

const wreckGetMock = vi.hoisted(() => vi.fn())

vi.mock('@hapi/wreck', () => ({
  default: { get: wreckGetMock }
}))

const keySetThatDoesNotVerifyTheToken = () => ({
  keys: [
    generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({
      format: 'jwk'
    })
  ]
})

const tokenSignedWithAnotherKey = () =>
  Jwt.token.generate(
    { sub: 'CRN123' },
    { key: 'another-signing-secret', algorithm: 'HS256' },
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
  const ecsLog = recordEcsLogLines()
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
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'error',
        message: 'Token verification failed for /auth/sign-in-oidc',
        url: { path: '/auth/sign-in-oidc' },
        ...ecsRequestFields(),
        error: {
          type: expect.any(String),
          message: expect.any(String),
          stack_trace: expect.any(String)
        }
      }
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
      {
        ...ECS_PLATFORM_FIELDS,
        'log.level': 'error',
        message: 'Bell auth failed for /auth/sign-in-oidc',
        url: { path: '/auth/sign-in-oidc' },
        ...ecsRequestFields(),
        error: {
          type: expect.any(String),
          message: expect.any(String),
          stack_trace: expect.any(String)
        }
      }
    ])
    expect(JSON.stringify(lines)).not.toContain(oauthState)
  })
})
