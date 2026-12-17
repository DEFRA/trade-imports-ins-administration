import { config } from '#/config/config.js'
import { journeyNotificationsClient } from './journey-notifications-client.js'

export const plantsNotificationClient = journeyNotificationsClient({
  baseUrl: config.get('tradeImportsPlantsBackendApi.baseUrl'),
  adminSecretHeader: 'Trade-Imports-Plants-Admin-Secret',
  adminSecret: config.get('tradeImportsPlantsAdminSecret'),
  backend: 'plants-backend'
})
