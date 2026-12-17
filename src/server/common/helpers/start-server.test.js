import { config } from '#/config/config.js'
import { startServer } from './start-server.js'
import { statusCodes } from '../constants/status-codes.js'
import { restoreConfigAfterEach } from '#/test-helpers/test-config.js'
import { useAuthDisabled } from '#/test-helpers/use-auth-disabled.js'
import { ecsLine, recordCdpCheckedLines } from '#/test-helpers/ecs-log-lines.js'
import { holdPort } from '#/test-helpers/hold-port.js'

const PORT = 3097
const SERVER_STARTED_MESSAGE = 'Server started successfully'

describe('#startServer', () => {
  useAuthDisabled()
  restoreConfigAfterEach(['port'])
  const ecsLog = recordCdpCheckedLines()

  beforeEach(() => {
    config.set('port', PORT)
  })

  describe('When server starts', () => {
    let server

    afterEach(async () => {
      await server.stop({ timeout: 0 })
    })

    test('Should start up the server and answer a health request', async () => {
      server = await startServer()

      const { result, statusCode } = await server.inject({
        method: 'GET',
        url: '/health'
      })

      expect(result).toEqual({ message: 'success' })
      expect(statusCode).toBe(statusCodes.ok)
    })

    test('Should log one start line with the port it listens on in tenant.message', async () => {
      server = await startServer()

      expect(ecsLog.linesWithMessage(SERVER_STARTED_MESSAGE)).toEqual([
        ecsLine({
          level: 'info',
          message: SERVER_STARTED_MESSAGE,
          fields: { tenant: { message: `port ${PORT}` } }
        })
      ])
      expect(ecsLog.levelledMessages()).toEqual([
        { level: 'info', message: 'Using Catbox Memory session cache' },
        { level: 'info', message: 'Checking 0 CA certificate configurations' },
        { level: 'info', message: 'Loaded 0 CA certificates' },
        {
          level: 'info',
          message:
            '/next/session not served: TRADE_IMPORTS_AUTH_URL and INS_PUBLIC_BASE_URL not set'
        },
        { level: 'info', message: SERVER_STARTED_MESSAGE }
      ])
    })
  })

  describe('When the server stops', () => {
    test('writes one whole schema-clean line saying so', async () => {
      const server = await startServer()
      await server.stop({ timeout: 0 })

      expect(ecsLog.linesWithMessage('Server stopped')).toEqual([
        ecsLine({ level: 'info', message: 'Server stopped' })
      ])
    })
  })

  describe('When the port is already held', () => {
    let releasePort

    beforeEach(async () => {
      releasePort = await holdPort(PORT)
    })

    afterEach(() => releasePort())

    test('Should reject with the address-in-use error', async () => {
      await expect(startServer()).rejects.toMatchObject({
        code: 'EADDRINUSE'
      })
    })
  })
})
