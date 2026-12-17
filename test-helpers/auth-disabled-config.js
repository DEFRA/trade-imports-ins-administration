/**
 * A `vi.mock` factory for `#/config/config.js`: the real module, with a config
 * whose `get` answers false for `auth.enabled` and the configured value for
 * every other key, and whose `set` writes to the real config.
 *
 * @param {() => Promise<{config: object}>} importOriginal - vitest's loader for the real module
 * @returns {Promise<{config: {get: (key: string) => unknown, set: (key: string, value: unknown) => void}}>}
 */
export const authDisabledConfig = async (importOriginal) => {
  const original = await importOriginal()
  const readKey = original.config.get.bind(original.config)
  return {
    ...original,
    config: {
      get: (key) => (key === 'auth.enabled' ? false : readKey(key)),
      set: original.config.set.bind(original.config)
    }
  }
}
