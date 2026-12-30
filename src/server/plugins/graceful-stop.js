import { createLogger } from '../common/helpers/logging/logger.js'
import { tenantFields } from '../common/helpers/logging/log-fields.js'

const shutdownSignals = ['SIGINT', 'SIGTERM']

const stopThenExit = async (server, logger) => {
  try {
    await server.stop({ timeout: 10000 })
    process.exit(0)
  } catch (error) {
    logger.error({ err: error }, 'Error during server shutdown')
    process.exit(1)
  }
}

/**
 * On SIGINT or SIGTERM, logs the signal and stops the server, letting requests in flight finish
 * for up to ten seconds while refusing new connections, then exits the
 * process: with 0 once stopped, or with 1 if stopping fails.
 * @satisfies {import('@hapi/hapi').Plugin}
 */
const stopOnShutdownSignals = {
  plugin: {
    name: 'stop-on-shutdown-signals',
    register(server) {
      const logger = createLogger()
      let stopping
      const onShutdownSignal = (signal) => {
        if (stopping) {
          logger.info('Server is already in stopping phase')
          return stopping
        }
        logger.info(
          tenantFields({ signal }),
          'Stopping server on shutdown signal'
        )
        stopping = stopThenExit(server, logger)
        return stopping
      }
      server.ext('onPreStart', () => {
        shutdownSignals.forEach((signal) =>
          process.on(signal, onShutdownSignal)
        )
      })
      server.ext('onPostStop', () => {
        shutdownSignals.forEach((signal) =>
          process.off(signal, onShutdownSignal)
        )
      })
    }
  }
}

export { stopOnShutdownSignals }
