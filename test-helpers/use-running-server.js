import { createServer } from '#/server/server.js'

/**
 * Creates and initialises a server in the `before` hook and stops it in the
 * `after` hook, so a test file and a hook pair decide how long it runs.
 *
 * @param {{
 *   before: (start: () => Promise<void>) => void,
 *   after: (stop: () => Promise<void>) => void
 * }} hooks - the vitest hooks that start and stop the server
 * @returns {{ server: import('@hapi/hapi').Server }} the server, set once the
 *   `before` hook has run
 */
export const useRunningServer = ({ before, after }) => {
  const running = {}

  before(async () => {
    running.server = await createServer()
    await running.server.initialize()
  })

  after(async () => {
    await running.server.stop({ timeout: 0 })
  })

  return running
}
