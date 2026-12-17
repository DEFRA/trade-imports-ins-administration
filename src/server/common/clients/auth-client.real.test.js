import { createServer } from 'node:http'

import { config } from '#/config/config.js'
import {
  close,
  listen,
  portNobodyListensOn
} from '#/test-helpers/local-http-server.js'
import {
  ecsError,
  ecsLine,
  recordCdpCheckedLines
} from '#/test-helpers/ecs-log-lines.js'
import { restoreConfigAfterEach } from '#/test-helpers/test-config.js'
import { authClient } from './auth-client.js'

const listenAnswering = async (answer) => {
  const received = []
  const server = createServer((request, response) => {
    received.push(request.headers)
    answer(response)
  })
  const port = await listen(server)
  return { server, received, port }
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
  const ecsLog = recordCdpCheckedLines()
  const startedServers = []

  const startAuthServiceAnswering = async (answer) => {
    const authService = await listenAnswering(answer)
    startedServers.push(authService.server)
    config.set(
      'tradeImportsAuthApi.baseUrl',
      `http://127.0.0.1:${authService.port}`
    )
    return authService
  }

  afterEach(async () => {
    await Promise.all(startedServers.splice(0).map(close))
  })

  test('Should send the session token and every browser header that tells a page load', async () => {
    const authService = await startAuthServiceAnswering(answerWithALiveSession)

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

  test('Should give up, and log the timeout at error with the auth backend and the time it waited, when the auth service does not answer in time', async () => {
    await startAuthServiceAnswering(neverAnswer)
    config.set('tradeImportsAuthApi.timeoutMs', 50)

    const checked = authClient.checkSession('trace-1', 'sealed-1', {})

    await expect(checked).rejects.toMatchObject({ name: 'TimeoutError' })
    expect(ecsLog.lines()).toEqual([
      ecsLine({
        level: 'error',
        message: 'Failed to check a session',
        fields: {
          event: { reason: 'no-answer-in-time' },
          tenant: { message: 'backend auth, timeoutMs 50' },
          error: {
            type: 'DOMException',
            message: 'The operation was aborted due to timeout',
            code: String(DOMException.TIMEOUT_ERR),
            stack_trace: expect.stringMatching(/^TimeoutError: /)
          }
        }
      })
    ])
  })

  test('Should reject, and log the refused connection at error with the auth backend, when the auth service refuses the connection', async () => {
    config.set(
      'tradeImportsAuthApi.baseUrl',
      `http://127.0.0.1:${await portNobodyListensOn()}`
    )

    const checked = authClient.checkSession('trace-1', 'sealed-1', {})

    await expect(checked).rejects.toMatchObject({ name: 'TypeError' })
    expect(ecsLog.lines()).toEqual([
      ecsLine({
        level: 'error',
        message: 'Failed to check a session',
        fields: {
          event: { reason: 'unreachable' },
          tenant: { message: 'backend auth' },
          error: {
            ...ecsError(new TypeError('fetch failed')),
            code: 'ECONNREFUSED'
          }
        }
      })
    ])
  })
})
