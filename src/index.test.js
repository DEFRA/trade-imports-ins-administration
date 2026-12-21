import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { config } from '#/config/config.js'
import {
  ecsError,
  ecsLine,
  recordCdpCheckedLines
} from '#/test-helpers/ecs-log-lines.js'
import { holdPort } from '#/test-helpers/hold-port.js'
import { settledCheckOf } from '#/test-helpers/settled-check.js'
import { restoreConfigAfterEach } from '#/test-helpers/test-config.js'

const PORT = 3096
const FIRST_BOOT_TIMEOUT_MS = 20_000

const wreckGetMock = vi.hoisted(() => vi.fn())

vi.mock('@hapi/wreck', () => ({
  default: { get: wreckGetMock }
}))

let bootCount = 0

const bootEntryPoint = () => {
  bootCount += 1
  return import(/* @vite-ignore */ `./index.js?boot=${bootCount}`)
}

const runTimersUntilSettled = async (promise) => {
  const hasSettled = settledCheckOf(promise)
  while (!hasSettled()) {
    await vi.advanceTimersToNextTimerAsync()
    await new Promise((resolve) => setImmediate(resolve))
  }
  return promise
}

describe('entry point', { timeout: FIRST_BOOT_TIMEOUT_MS }, () => {
  restoreConfigAfterEach(['port', 'auth.enabled'])
  const ecsLog = recordCdpCheckedLines()
  const originalExitCode = process.exitCode
  let listenersBefore
  let releasePort
  let exit

  const addedUnhandledRejectionListeners = () =>
    process
      .listeners('unhandledRejection')
      .filter((listener) => !listenersBefore.includes(listener))

  const unhandledRejectionListener = () =>
    addedUnhandledRejectionListeners().at(0)

  beforeEach(async () => {
    listenersBefore = process.listeners('unhandledRejection')
    exit = vi.spyOn(process, 'exit').mockImplementation(() => {})
    config.set('port', PORT)
    config.set('auth.enabled', false)
    releasePort = await holdPort(PORT)
  })

  afterEach(async () => {
    for (const listener of addedUnhandledRejectionListeners()) {
      process.off('unhandledRejection', listener)
    }
    process.exitCode = originalExitCode
    vi.useRealTimers()
    vi.restoreAllMocks()
    await releasePort()
  })

  describe('when the server cannot listen on its port', () => {
    test('exits with code 1', async () => {
      await bootEntryPoint()

      expect(exit).toHaveBeenCalledWith(1)
    })

    test('logs the start failure with its error', async () => {
      const addressInUse = new Error(
        `listen EADDRINUSE: address already in use ${config.get('host')}:${PORT}`
      )

      await bootEntryPoint()

      expect(ecsLog.linesWithMessage('Server failed to start')).toEqual([
        ecsLine({
          level: 'error',
          message: 'Server failed to start',
          fields: { error: { ...ecsError(addressInUse), code: 'EADDRINUSE' } }
        })
      ])
    })
  })

  describe('when Defra ID refuses every OIDC discovery request', () => {
    test('logs the discovery failure with its error, and the start failure without it', async () => {
      const refusal = Object.assign(
        new Error('connect ECONNREFUSED 127.0.0.1:3007'),
        { code: 'ECONNREFUSED' }
      )
      config.set('auth.enabled', true)
      vi.useFakeTimers({ toFake: ['setTimeout'] })
      wreckGetMock.mockRejectedValue(refusal)

      await runTimersUntilSettled(bootEntryPoint())

      expect({
        discoveryFailure: ecsLog.linesWithMessage('OIDC discovery failed'),
        startFailure: ecsLog.linesWithMessage('Server failed to start')
      }).toEqual({
        discoveryFailure: [
          ecsLine({
            level: 'error',
            message: 'OIDC discovery failed',
            fields: {
              url: { full: config.get('defraId.oidcDiscoveryUrl') },
              tenant: { message: 'attempt 4' },
              error: { ...ecsError(refusal), code: 'ECONNREFUSED' }
            }
          })
        ],
        startFailure: [
          ecsLine({ level: 'error', message: 'Server failed to start' })
        ]
      })
    })
  })

  describe('on an unhandled rejection', () => {
    test('marks the process as failed', async () => {
      await bootEntryPoint()

      unhandledRejectionListener()(new Error('boom'))

      expect(process.exitCode).toBe(1)
    })

    test('logs the rejection with its error', async () => {
      const rejection = new Error('boom')
      await bootEntryPoint()

      unhandledRejectionListener()(rejection)

      expect(ecsLog.linesWithMessage('Unhandled rejection')).toEqual([
        ecsLine({
          level: 'error',
          message: 'Unhandled rejection',
          fields: { error: ecsError(rejection) }
        })
      ])
    })
  })
})
