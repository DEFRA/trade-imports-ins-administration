import { Agent as HttpAgent } from 'node:http'
import { Agent as HttpsAgent } from 'node:https'
import Wreck from '@hapi/wreck'
import { ProxyAgent, setGlobalDispatcher } from 'undici'

import { createLogger } from '../logging/logger.js'
import { config } from '#/config/config.js'

const proxyWreckCallsTo = (proxyUrl) => {
  const proxyEnv = { HTTP_PROXY: proxyUrl, HTTPS_PROXY: proxyUrl }
  Wreck.agents.http = new HttpAgent({ proxyEnv })
  Wreck.agents.https = new HttpsAgent({ proxyEnv })
}

/**
 * When HTTP_PROXY is set, sends every fetch and every Wreck call in the
 * process, Bell's included, through that proxy.
 */
export function setupProxy() {
  const proxyUrl = config.get('httpProxy')

  if (proxyUrl) {
    createLogger().info('Outbound fetch and Wreck calls use the HTTP proxy')
    setGlobalDispatcher(new ProxyAgent(proxyUrl))
    proxyWreckCallsTo(proxyUrl)
  }
}
