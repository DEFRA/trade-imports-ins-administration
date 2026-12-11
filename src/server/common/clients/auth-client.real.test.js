import { createServer } from 'node:http'

import { config } from '#/config/config.js'
import { recordModuleLoggerError } from '#/test-helpers/module-logger-lines.js'
import { restoreConfigAfterEach } from '#/test-helpers/restore-config-after-each.js'
import { authClient } from './auth-client.js'

const listenAnswering = async (answer) => {
  const received = []
  const server = createServer((request, response) => {
    received.push(request.headers)
    answer(response)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, received, port: server.address().port }
}

const answerWithALiveSession = (response) => {
  response.writeHead(200, { 'content-type': 'application/json' })
  response.end(JSON.stringify({ roles: [] }))
}

const neverAnswer = () => {}

describe('#authClient over the network', () => {
  restoreConfigAfterEach([
    'tradeImportsAuthApi.baseUrl',
    'tradeImportsAuthApi.timeoutMs'
  ])
  const errors = recordModuleLoggerError()
  let authService

  const authServiceAnswering = async (answer) => {
    authService = await listenAnswering(answer)
    config.set(
      'tradeImportsAuthApi.baseUrl',
      `http://127.0.0.1:${authService.port}`
    )
  }

  afterEach(async () => {
    authService.server.closeAllConnections()
    await new Promise((resolve) => authService.server.close(resolve))
  })

  test('Should send the session token and every browser header that tells a page load', async () => {
    await authServiceAnswering(answerWithALiveSession)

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

  test('Should give up, and log it with the backend and trace id, when the auth service does not answer within the timeout', async () => {
    await authServiceAnswering(neverAnswer)
    config.set('tradeImportsAuthApi.timeoutMs', 50)

    const checked = authClient.checkSession('trace-1', 'sealed-1', {})

    await expect(checked).rejects.toMatchObject({ name: 'TimeoutError' })
    expect(
      errors
        .entriesWith('Failed to check a session: no answer within 50 ms')
        .map(({ fields }) => ({
          backend: fields.backend,
          traceId: fields.traceId
        }))
    ).toEqual([{ backend: 'auth', traceId: 'trace-1' }])
  })
})
