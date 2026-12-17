import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { pino } from 'pino'

import { recordRequestLogFields } from '#/server/common/helpers/logging/request-log-fields.js'
import {
  ecsLine,
  recordingLogger,
  recordLogsWrittenTo
} from '#/test-helpers/ecs-log-lines.js'

vi.mock('@defra/cdp-auditing', () => ({ setAuditDestination: vi.fn() }))

const originalLogFormat = process.env.LOG_FORMAT

const useLogFormat = (format) => {
  process.env.LOG_FORMAT = format
}

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  vi.restoreAllMocks()
  if (originalLogFormat === undefined) {
    delete process.env.LOG_FORMAT
  } else {
    process.env.LOG_FORMAT = originalLogFormat
  }
})

describe('logger destination in ECS format', () => {
  test('Should hand the audit logger the exported log destination', async () => {
    useLogFormat('ecs')
    const { logDestination } = await import('./logger-options.js')
    const { setAuditDestination } = await import('@defra/cdp-auditing')

    expect(logDestination).toBeDefined()
    expect(setAuditDestination).toHaveBeenCalledWith(logDestination)
  })

  test('Should build the request logger on the module logger, so request and module lines share one destination', async () => {
    useLogFormat('ecs')
    const { logDestination } = await import('./logger-options.js')
    const { requestLogger } = await import('./request-logger.js')
    const { createLogger } =
      await import('#/server/common/helpers/logging/logger.js')
    createLogger().level = 'info'
    const written = []
    recordLogsWrittenTo(logDestination, written)

    requestLogger.options.instance.fatal('Through the request logger instance')
    createLogger().fatal('Through the module logger')

    expect(requestLogger.options.instance).toBe(createLogger())
    expect(written.map(({ message }) => message)).toEqual([
      'Through the request logger instance',
      'Through the module logger'
    ])
  })
})

describe('logger destination in pino-pretty format', () => {
  test('Should write the module logger to the destination it hands the audit logger', async () => {
    useLogFormat('pino-pretty')
    const { logDestination } = await import('./logger-options.js')
    const { createLogger } =
      await import('#/server/common/helpers/logging/logger.js')
    const { setAuditDestination } = await import('@defra/cdp-auditing')

    expect(logDestination).toBeDefined()
    expect(createLogger()[pino.symbols.streamSym]).toBe(logDestination)
    expect(setAuditDestination).toHaveBeenCalledWith(logDestination)
  })
})

describe('loggerOptions', () => {
  test('Should nest the request fields recorded for a child logger with the http fields the line carries', () => {
    const logger = recordingLogger()
    const requestLogger = logger.child({})
    recordRequestLogFields(requestLogger, {
      http: { request: { method: 'GET' } },
      url: { path: '/page' }
    })

    requestLogger.info(
      { http: { response: { status_code: 200 } } },
      'Page shown'
    )

    expect(logger.entries).toEqual([
      ecsLine({
        level: 'info',
        message: 'Page shown',
        fields: {
          http: { request: { method: 'GET' }, response: { status_code: 200 } },
          url: { path: '/page' }
        }
      })
    ])
  })
})
