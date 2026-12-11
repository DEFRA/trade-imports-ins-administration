import { createServer } from 'node:http'

import { config } from '#/config/config.js'
import { restoreConfigAfterEach } from '#/test-helpers/restore-config-after-each.js'
import { authClient } from './auth-client.js'

const listenRecordingHeaders = async () => {
  const received = []
  const server = createServer((request, response) => {
    received.push(request.headers)
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ roles: [] }))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, received, port: server.address().port }
}

describe('#authClient over the network', () => {
  restoreConfigAfterEach(['tradeImportsAuthApi.baseUrl'])
  let authService

  beforeEach(async () => {
    authService = await listenRecordingHeaders()
    config.set(
      'tradeImportsAuthApi.baseUrl',
      `http://127.0.0.1:${authService.port}`
    )
  })

  afterEach(async () => {
    await new Promise((resolve) => authService.server.close(resolve))
  })

  test('Should send the session token and every browser header that tells a page load', async () => {
    await authClient.checkSession('trace-1', 'sealed-1', {
      'sec-fetch-site': 'none',
      'sec-fetch-mode': 'navigate',
      'sec-fetch-dest': 'document',
      accept: 'text/html'
    })

    expect(authService.received[0]).toEqual(
      expect.objectContaining({
        'ins-session-token': 'sealed-1',
        'ins-browser-fetch-site': 'none',
        'ins-browser-fetch-mode': 'navigate',
        'ins-browser-fetch-dest': 'document',
        'ins-browser-accept': 'text/html'
      })
    )
  })
})
