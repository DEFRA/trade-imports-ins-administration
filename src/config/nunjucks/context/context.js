import path from 'node:path'
import { readFileSync } from 'node:fs'

import { config } from '#/config/config.js'
import { buildNavigation } from './build-navigation.js'
import { createLogger } from '#/server/common/helpers/logging/logger.js'

const logger = createLogger()
const assetPath = config.get('assetPath')
const manifestPath = path.join(
  config.get('root'),
  '.public/.vite/manifest.json'
)

let viteManifest

// A vite dev server serves the client sources at their own paths and writes no
// manifest. Anything else serves the built files, whose names carry a hash.
const servesBuiltAssets = () => !config.get('assets.viteDevServer')

const signedInUser = async (request) => {
  const sessionId = request.auth?.credentials?.sessionId
  const session = sessionId
    ? await request.server.app.cache.get(sessionId)
    : null

  if (!session) {
    return { isAuthenticated: false }
  }

  return {
    isAuthenticated: true,
    displayName: session.displayName || session.email || 'User',
    email: session.email
  }
}

export async function context(request) {
  if (servesBuiltAssets() && !viteManifest) {
    try {
      viteManifest = JSON.parse(readFileSync(manifestPath, 'utf-8'))
    } catch (error) {
      logger.error(
        { err: error, manifestPath },
        'Asset manifest could not be read, falling back to unhashed asset paths'
      )
    }
  }

  return {
    assetPath: `${assetPath}/assets`,
    serviceName: config.get('serviceName'),
    serviceUrl: '/',
    authEnabled: config.get('auth.enabled'),
    userSession: await signedInUser(request),
    breadcrumbs: [],
    navigation: buildNavigation(request),
    getAssetPath(asset) {
      if (!servesBuiltAssets()) {
        return `${assetPath}/${asset}`
      }

      const builtAsset = viteManifest?.[asset]?.file
      return `${assetPath}/${builtAsset ?? asset}`
    }
  }
}
