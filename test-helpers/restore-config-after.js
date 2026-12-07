import { afterEach } from 'vitest'

import { config } from '#/config/config.js'

/**
 * Puts the given config keys back as they were once the test has run.
 *
 * @param {string[]} keys - the config keys a test sets
 * @param {{after?: (restore: () => void) => void}} [options] - the vitest hook
 *   that restores; `afterEach` unless given
 */
export const restoreConfigAfter = (keys, { after = afterEach } = {}) => {
  const originalValues = Object.fromEntries(
    keys.map((key) => [key, config.get(key)])
  )
  after(() => {
    for (const key of keys) {
      config.set(key, originalValues[key])
    }
  })
}
