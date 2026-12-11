import inert from '@hapi/inert'

import { home } from '../routes/home/index.js'
import { about } from '../routes/about/index.js'
import { health } from '../routes/health/index.js'
import { notifications } from '../routes/animals/notifications/index.js'
import { outboxEvents } from '../routes/animals/outbox-events/index.js'
import { dlqEvents } from '../routes/animals/dlq-events/index.js'
import { plantsNotifications } from '../routes/plants/notifications/index.js'
import { signout } from '../routes/signout/index.js'
import { nextSession } from '../routes/next-session/index.js'
import { serveStaticFiles } from './serve-static-files.js'
import { config } from '#/config/config.js'

const applicationRoutes = () => {
  const routes = [
    home,
    about,
    notifications,
    outboxEvents,
    dlqEvents,
    plantsNotifications,
    nextSession
  ]
  return config.get('auth.enabled') ? [...routes, signout] : routes
}

const serveFromVite = async (server) => {
  const { createServer: createViteServer } = await import('vite')
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'custom'
  })
  const { default: hapiConnect } = await import('@defra/hapi-connect')

  await server.register({
    plugin: hapiConnect,
    options: {
      path: '/public',
      middleware: [vite.middlewares]
    }
  })
}

export const router = {
  plugin: {
    name: 'router',
    async register(server) {
      await server.register([inert])
      // Health-check route. Used by platform to check if service is running, do not remove!
      await server.register([health])

      await server.register(applicationRoutes())

      if (config.get('assets.viteDevServer')) {
        await serveFromVite(server)
      } else {
        await server.register(serveStaticFiles)
      }
    }
  }
}
