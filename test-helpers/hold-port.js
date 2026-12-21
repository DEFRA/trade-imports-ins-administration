import net from 'node:net'

const releaseOf = (holder) => () =>
  new Promise((resolve) => holder.close(resolve))

/**
 * Listens on `port` so that nothing else can.
 *
 * @param {number} port - the port to hold
 * @returns {Promise<() => Promise<void>>} resolves, once the port is held, to
 *   a function that lets it go
 */
export const holdPort = (port) =>
  new Promise((resolve, reject) => {
    const holder = net.createServer()
    holder.once('error', reject)
    holder.listen(port, () => resolve(releaseOf(holder)))
  })
