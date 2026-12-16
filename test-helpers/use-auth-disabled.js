import { afterAll, beforeAll } from 'vitest'

import { config } from '#/config/config.js'
import { restoreConfigAfter } from './restore-config-after.js'

/**
 * Turns authentication off for every test of the enclosing `describe` and puts
 * it back after. Call it before the server is created.
 */
export const useAuthDisabled = () => {
  restoreConfigAfter(['auth.enabled'], { restoreIn: afterAll })

  beforeAll(() => {
    config.set('auth.enabled', false)
  })
}
