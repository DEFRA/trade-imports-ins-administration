import { afterEach, beforeEach } from 'vitest'

import { config } from '#/config/config.js'
import { restoreConfigAfter } from './restore-config-after.js'
import { useRunningServer } from './use-running-server.js'

/**
 * Starts a server with auth enabled before each test of the enclosing
 * `describe`, stops it after, and restores `auth.enabled`.
 *
 * @returns {{ server: import('@hapi/hapi').Server }} the server of the running test
 */
export const useAuthEnabledServer = () => {
  restoreConfigAfter(['auth.enabled'])

  beforeEach(() => {
    config.set('auth.enabled', true)
  })

  return useRunningServer({ before: beforeEach, after: afterEach })
}
