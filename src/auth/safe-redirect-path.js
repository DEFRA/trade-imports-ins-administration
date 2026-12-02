import { isSafeRedirect } from '#/server/common/helpers/is-safe-redirect.js'

/**
 * The path to send a signed-in operator to, from a redirect they arrived with:
 * the redirect itself when it stays on this host, and the dashboard otherwise.
 *
 * @param {string} [redirect] - The redirect carried on the request
 * @returns {string} A path on this host
 */
export const safeRedirectPath = (redirect) =>
  isSafeRedirect(redirect) ? redirect : '/'
