import { afterAll, beforeAll } from 'vitest'

import { useAuthDisabled } from './use-auth-disabled.js'
import { useRunningServer } from './use-running-server.js'

/**
 * Starts a server with authentication off before the tests of the enclosing
 * `describe`, stops it after them, and puts `auth.enabled` back.
 *
 * @returns {{ server: import('@hapi/hapi').Server }} the server of the running tests
 */
export const useAuthDisabledServer = () => {
  useAuthDisabled()

  return useRunningServer({ before: beforeAll, after: afterAll })
}
