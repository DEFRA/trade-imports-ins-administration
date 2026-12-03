import {
  plantsNotificationsController,
  deletePlantsNotificationsController,
  deleteAllPlantsNotificationsController
} from './controller.js'

/**
 * Sets up the routes used in the plant notifications page.
 * These routes are registered in src/server/plugins/router.js.
 */
export const plantsNotifications = {
  plugin: {
    name: 'plants-notifications',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/plants/notifications',
          ...plantsNotificationsController
        },
        {
          method: 'DELETE',
          path: '/plants/notifications',
          ...deletePlantsNotificationsController
        },
        {
          method: 'DELETE',
          path: '/plants/notifications/all',
          ...deleteAllPlantsNotificationsController
        }
      ])
    }
  }
}
