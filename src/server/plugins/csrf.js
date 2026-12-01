import Crumb from '@hapi/crumb'
import { config } from '#/config/config.js'

const isUnprotectedPath = (path) =>
  path.startsWith('/health') ||
  path.startsWith('/assets') ||
  path.startsWith('/public')

export const csrf = {
  plugin: Crumb,
  options: {
    cookieOptions: {
      isSecure: config.get('csrf.cookie.secure'),
      isHttpOnly: true,
      isSameSite: 'Strict'
    },
    skip: (request) =>
      !config.get('csrf.enabled') || isUnprotectedPath(request.path)
  }
}
