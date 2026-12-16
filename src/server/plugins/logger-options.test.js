import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { pino } from 'pino'

import { recordLogsWrittenTo } from '#/test-helpers/ecs-log-lines.js'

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
  test('Should hand the audit logger the destination the module logger writes to', async () => {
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
