import { createServer } from 'node:http'

import { config } from '#/config/config.js'
import {
  close,
  listen,
  portNobodyListensOn
} from '#/test-helpers/local-http-server.js'
import { recordModuleLoggerError } from '#/test-helpers/module-logger-lines.js'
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
  const errors = recordModuleLoggerError()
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

  test('Should give up, and log the error naming the auth backend, when the auth service does not answer within the timeout', async () => {
    await startAuthServiceAnswering(neverAnswer)
    config.set('tradeImportsAuthApi.timeoutMs', 50)

    const checked = authClient.checkSession('trace-1', 'sealed-1', {})

    await expect(checked).rejects.toMatchObject({ name: 'TimeoutError' })
    expect(
      errors
        .entriesWith(
          'Failed to check a session: backend auth gave no answer within 50 ms'
        )
        .map(({ fields }) => ({
          fields: Object.keys(fields),
          err: fields.err.name
        }))
    ).toEqual([{ fields: ['err'], err: 'TimeoutError' }])
  })

  test('Should reject, and log the error naming the auth backend, when the auth service refuses the connection', async () => {
    config.set(
      'tradeImportsAuthApi.baseUrl',
      `http://127.0.0.1:${await portNobodyListensOn()}`
    )

    const checked = authClient.checkSession('trace-1', 'sealed-1', {})

    await expect(checked).rejects.toMatchObject({ name: 'TypeError' })
    expect(
      errors
        .entriesWith(
          'Failed to check a session: backend auth could not be reached'
        )
        .map(({ fields }) => ({
          fields: Object.keys(fields),
          code: fields.err.cause.code
        }))
    ).toEqual([{ fields: ['err'], code: 'ECONNREFUSED' }])
  })
})
