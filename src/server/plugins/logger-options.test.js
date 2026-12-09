import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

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
    vi.spyOn(logDestination, 'write').mockImplementation((line) => {
      written.push(JSON.parse(line))
      return true
    })

    requestLogger.options.instance.fatal('Through the request logger instance')
    createLogger().fatal('Through the module logger')

    expect(requestLogger.options.instance).toBe(createLogger())
    expect(written.map(({ message }) => message)).toEqual([
      'Through the request logger instance',
      'Through the module logger'
    ])
  })

  test('Should give the request logger no stream of its own', async () => {
    useLogFormat('ecs')
    const { requestLogger } = await import('./request-logger.js')

    expect(requestLogger.options).not.toHaveProperty('stream')
  })
})

describe('logger destination in pino-pretty format', () => {
  test('Should build a destination with no transport option and hand it to the audit logger', async () => {
    useLogFormat('pino-pretty')
    const { logDestination, loggerOptions } =
      await import('./logger-options.js')
    const { setAuditDestination } = await import('@defra/cdp-auditing')

    expect(logDestination).toBeDefined()
    expect(loggerOptions).not.toHaveProperty('transport')
    expect(setAuditDestination).toHaveBeenCalledWith(logDestination)
  })
})
