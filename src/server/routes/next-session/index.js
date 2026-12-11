import { config } from '#/config/config.js'
import { createLogger } from '#/server/common/helpers/logging/logger.js'
import { nextSessionController } from './controller.js'

const logger = createLogger()

export const nextSession = {
  plugin: {
    name: 'next-session',
    register(server) {
      if (
        !config.get('tradeImportsAuthApi.baseUrl') ||
        !config.get('insPublic.baseUrl')
      ) {
        logger.info(
          'No auth service or INS public base URL set, /next/session not served'
        )
        return
      }

      server.route({
        method: 'GET',
        path: '/next/session',
        ...nextSessionController
      })
    }
  }
}
