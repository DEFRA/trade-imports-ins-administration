import { afterEach } from 'vitest'

import { config } from '#/config/config.js'

export const restoreConfigAfter = (keys, { restoreIn = afterEach } = {}) => {
  const originalValues = Object.fromEntries(
    keys.map((key) => [key, config.get(key)])
  )
  restoreIn(() => {
    for (const key of keys) {
      config.set(key, originalValues[key])
    }
  })
}
