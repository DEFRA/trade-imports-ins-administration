import {
  notificationsController,
  deleteNotificationsController,
  deleteAllNotificationsController
} from './controller.js'

/**
 * Sets up the routes used in the notifications page.
 * These routes are registered in src/server/router.js.
 */
export const notifications = {
  plugin: {
    name: 'notifications',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/animals/notifications',
          ...notificationsController
        },
        {
          method: 'DELETE',
          path: '/animals/notifications',
          ...deleteNotificationsController
        },
        {
          method: 'DELETE',
          path: '/animals/notifications/all',
          ...deleteAllNotificationsController
        }
      ])
    }
  }
}
