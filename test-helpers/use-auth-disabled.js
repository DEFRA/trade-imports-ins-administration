import { setConfigForDescribe } from './test-config.js'

/**
 * Turns authentication off for every test of the enclosing `describe` and puts
 * it back after. Call it before the server is created.
 */
export const useAuthDisabled = () => {
  setConfigForDescribe({ 'auth.enabled': false })
}
