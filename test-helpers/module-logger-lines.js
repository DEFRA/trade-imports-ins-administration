import { afterEach, beforeEach, vi } from 'vitest'

import { createLogger } from '#/server/common/helpers/logging/logger.js'

const recordModuleLogger = (level) => {
  const entries = []
  let spy

  beforeEach(() => {
    entries.length = 0
    spy = vi
      .spyOn(createLogger(), level)
      .mockImplementation((fields, message) => {
        entries.push({ fields, message })
      })
  })

  afterEach(() => {
    spy.mockRestore()
  })

  return {
    entriesWith: (message) =>
      entries.filter((entry) => entry.message === message)
  }
}

/**
 * Records the info lines the module-level logger writes during each test of the
 * enclosing `describe`, and restores the logger afterwards.
 *
 * @returns {{ entriesWith: (message: string) => Array<{ fields: object, message: string }> }}
 */
export const recordModuleLoggerInfo = () => recordModuleLogger('info')

/**
 * Records the warn lines the module-level logger writes during each test of the
 * enclosing `describe`, and restores the logger afterwards.
 *
 * @returns {{ entriesWith: (message: string) => Array<{ fields: object, message: string }> }}
 */
export const recordModuleLoggerWarn = () => recordModuleLogger('warn')

/**
 * Records the error lines the module-level logger writes during each test of
 * the enclosing `describe`, and restores the logger afterwards.
 *
 * @returns {{ entriesWith: (message: string) => Array<{ fields: object, message: string }> }}
 */
export const recordModuleLoggerError = () => recordModuleLogger('error')
