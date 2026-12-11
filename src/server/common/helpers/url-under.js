/**
 * A path under a configured base URL, whether or not the base URL ends in a
 * slash.
 *
 * @param {string} baseUrl - the base URL, such as a backend's
 * @param {string} path - the path, starting with a slash
 * @returns {string} the URL of the path under the base URL
 */
export const urlUnder = (baseUrl, path) =>
  `${baseUrl.replace(/\/$/, '')}${path}`
