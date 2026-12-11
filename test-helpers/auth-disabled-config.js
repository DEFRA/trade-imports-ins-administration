/**
 * A `vi.mock` factory for `#/config/config.js` that turns authentication off
 * and leaves every other key as configured, so a server test can start a
 * server without reaching Defra ID for its OIDC discovery document. Setting a
 * key sets it on the real config, so the config helpers in this folder can set
 * and restore keys for a test.
 *
 * @param {() => Promise<{config: object}>} importOriginal - vitest's loader for the real module
 * @returns {Promise<{config: {get: (key: string) => unknown, set: (key: string, value: unknown) => void}}>}
 */
export const authDisabledConfig = async (importOriginal) => {
  const { config } = await importOriginal()
  const readKey = config.get.bind(config)
  return {
    config: {
      get: (key) => (key === 'auth.enabled' ? false : readKey(key)),
      set: config.set.bind(config)
    }
  }
}
