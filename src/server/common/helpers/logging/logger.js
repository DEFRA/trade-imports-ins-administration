import { pino } from 'pino'

import {
  logDestination,
  loggerOptions
} from '#/server/plugins/logger-options.js'

const { transport, ...options } = loggerOptions
const destination =
  logDestination ??
  (transport ? pino.transport(transport) : pino.destination(1))

const logger = pino(options, destination)

function createLogger() {
  return logger
}

export { createLogger }
