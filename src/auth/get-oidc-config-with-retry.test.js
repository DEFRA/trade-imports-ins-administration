import { vi } from 'vitest'
import { getOidcConfigWithRetry } from './get-oidc-config-with-retry.js'
import { config } from '#/config/config.js'
import { restoreConfigAfter } from '#/test-helpers/restore-config-after.js'
import { isErrorLogged } from '#/server/common/helpers/logging/logged-error.js'
import {
  ecsError,
  ecsLine,
  cdpCheckedRecordingLogger
} from '#/test-helpers/ecs-log-lines.js'

const wreckGetMock = vi.hoisted(() => vi.fn())

vi.mock('@hapi/wreck', () => ({
  default: { get: wreckGetMock }
}))

function timedOut() {
  const error = new AggregateError(
    [new Error('connect ETIMEDOUT 127.0.0.1:3007')],
    'ETIMEDOUT'
  )
  error.code = 'ETIMEDOUT'
  return error
}

describe('getOidcConfigWithRetry', () => {
  const discoveryUrl =
    'https://defra-id-stub/idp/.well-known/openid-configuration'
  const payload = { authorization_endpoint: 'https://defra-id-stub/auth' }

  const discoveryFailureLine = ({ level, message, attempt }) =>
    ecsLine({
      level,
      message,
      fields: {
        url: { full: discoveryUrl },
        tenant: { message: `attempt ${attempt}` },
        error: ecsError(timedOut())
      }
    })

  let logger

  restoreConfigAfter(['defraId.oidcDiscoveryUrl'])

  beforeEach(() => {
    vi.useFakeTimers()
    wreckGetMock.mockReset()
    config.set('defraId.oidcDiscoveryUrl', discoveryUrl)

    logger = cdpCheckedRecordingLogger()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  test('returns the discovery document without retrying when the first call succeeds', async () => {
    wreckGetMock.mockResolvedValue({ payload })

    await expect(getOidcConfigWithRetry(logger)).resolves.toEqual(payload)

    expect(wreckGetMock).toHaveBeenCalledTimes(1)
    expect(logger.entries).toEqual([])
  })

  test('retries after a timeout and returns the document once the provider answers', async () => {
    wreckGetMock
      .mockRejectedValueOnce(timedOut())
      .mockResolvedValueOnce({ payload })

    const result = getOidcConfigWithRetry(logger)
    let settled = false
    const tracked = result.then((value) => {
      settled = true
      return value
    })

    await vi.advanceTimersByTimeAsync(999)
    expect(settled).toBe(false)

    await vi.advanceTimersByTimeAsync(1)

    await expect(tracked).resolves.toEqual(payload)
    expect(wreckGetMock).toHaveBeenCalledTimes(2)
    expect(logger.entries).toEqual([
      discoveryFailureLine({
        level: 'warn',
        message: 'OIDC discovery failed, retrying',
        attempt: 1
      })
    ])
  })

  test('gives up only after the full 1s, 2s and 4s backoff, logs the discovery URL and final attempt, and throws an error, marked as logged', async () => {
    wreckGetMock.mockRejectedValue(timedOut())

    const result = getOidcConfigWithRetry(logger)
    let settled = false
    const tracked = result.catch((error) => {
      settled = true
      return error
    })

    await vi.advanceTimersByTimeAsync(6999)
    expect(settled).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    const error = await tracked

    expect(error.message).toBe('OIDC discovery failed')
    expect(error.cause.code).toBe('ETIMEDOUT')
    expect(isErrorLogged(error)).toBe(true)
    expect(wreckGetMock).toHaveBeenCalledTimes(4)
    expect(logger.entries).toEqual([
      discoveryFailureLine({
        level: 'warn',
        message: 'OIDC discovery failed, retrying',
        attempt: 1
      }),
      discoveryFailureLine({
        level: 'warn',
        message: 'OIDC discovery failed, retrying',
        attempt: 2
      }),
      discoveryFailureLine({
        level: 'warn',
        message: 'OIDC discovery failed, retrying',
        attempt: 3
      }),
      discoveryFailureLine({
        level: 'error',
        message: 'OIDC discovery failed',
        attempt: 4
      })
    ])
  })
})
