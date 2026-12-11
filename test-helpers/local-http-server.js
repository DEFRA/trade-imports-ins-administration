/**
 * Starts a Node HTTP server listening on 127.0.0.1.
 *
 * @param {import('node:http').Server} server - the server to start
 * @param {number} [port] - the port, or 0 for any free one
 * @returns {Promise<number>} the port it listens on
 */
export const listen = async (server, port = 0) => {
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  return server.address().port
}

/**
 * Stops a server, closing every connection it still holds.
 *
 * @param {import('node:http').Server} server - the server to stop
 * @returns {Promise<void>}
 */
export const close = (server) => {
  server.closeAllConnections()
  return new Promise((resolve) => server.close(resolve))
}
