import { afterAll, afterEach, beforeAll } from 'vitest'

import { config } from '#/config/config.js'

export const restoreConfigAfterEach = (keys) => {
  const originalValues = Object.fromEntries(
    keys.map((key) => [key, config.get(key)])
  )
  afterEach(() => {
    for (const key of keys) {
      config.set(key, originalValues[key])
    }
  })
}

/**
 * Sets config keys for the enclosing `describe`: before the `beforeAll` hooks
 * registered after it, and back to their values afterwards.
 *
 * @param {Record<string, unknown>} values - each key's value for the describe
 */
export const setConfigForDescribe = (values) => {
  const originalValues = {}
  beforeAll(() => {
    for (const [key, value] of Object.entries(values)) {
      originalValues[key] = config.get(key)
      config.set(key, value)
    }
  })
  afterAll(() => {
    for (const [key, value] of Object.entries(originalValues)) {
      config.set(key, value)
    }
  })
}
