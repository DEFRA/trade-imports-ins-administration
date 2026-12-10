import net from 'node:net'

import { config } from '#/config/config.js'
import { startServer } from './start-server.js'
import { statusCodes } from '../constants/status-codes.js'
import { restoreConfigAfter } from '#/test-helpers/restore-config-after.js'
import { useAuthDisabled } from '#/test-helpers/use-auth-disabled.js'
import {
  ECS_PLATFORM_FIELDS,
  recordEcsLogLines
} from '#/test-helpers/ecs-log-lines.js'

const PORT = 3097

const holdPort = (port) =>
  new Promise((resolve, reject) => {
    const holder = net.createServer()
    holder.once('error', reject)
    holder.listen(port, () => resolve(holder))
  })

describe('#startServer', () => {
  useAuthDisabled()
  restoreConfigAfter(['port'])
  const ecsLog = recordEcsLogLines()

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

    test('Should log that it started, and the port it listens on in tenant.message', async () => {
      server = await startServer()

      expect(ecsLog.linesWithMessage('Server started successfully')).toEqual([
        {
          ...ECS_PLATFORM_FIELDS,
          'log.level': 'info',
          message: 'Server started successfully'
        }
      ])
      expect(
        ecsLog.linesWithMessage('Frontend is available on localhost')
      ).toEqual([
        {
          ...ECS_PLATFORM_FIELDS,
          'log.level': 'info',
          message: 'Frontend is available on localhost',
          tenant: { message: `port ${PORT}` }
        }
      ])
    })
  })

  describe('When the port is already held', () => {
    let holder

    beforeEach(async () => {
      holder = await holdPort(PORT)
    })

    afterEach(async () => {
      await new Promise((resolve) => holder.close(resolve))
    })

    test('Should reject with the address-in-use error', async () => {
      await expect(startServer()).rejects.toMatchObject({
        code: 'EADDRINUSE'
      })
    })
  })
})
