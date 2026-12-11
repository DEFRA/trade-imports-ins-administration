import { nextSessionController } from './controller.js'

export const nextSession = {
  plugin: {
    name: 'next-session',
    register(server) {
      server.route({
        method: 'GET',
        path: '/next/session',
        ...nextSessionController
      })
    }
  }
}
