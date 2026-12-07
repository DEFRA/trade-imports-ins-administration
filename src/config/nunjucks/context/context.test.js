import { vi } from 'vitest'

import {
  ECS_PLATFORM_FIELDS,
  recordLogsWrittenTo
} from '#/test-helpers/ecs-log-lines.js'

const mockReadFileSync = vi.fn()

vi.mock('node:fs', async () => {
  const nodeFs = await import('node:fs')

  return {
    ...nodeFs,
    readFileSync: () => mockReadFileSync()
  }
})

describe('context and cache', () => {
  beforeEach(() => {
    mockReadFileSync.mockReset()
    vi.resetModules()
  })

  describe('#context', () => {
    const mockRequest = { path: '/' }

    describe('When Vite manifest file read succeeds', () => {
      let contextImport
      let contextResult

      beforeAll(async () => {
        contextImport = await import('./context.js')
      })

      beforeEach(async () => {
        // Return JSON string
        mockReadFileSync.mockReturnValue(`{
        "application.js": "javascripts/application.js",
        "stylesheets/application.scss": "stylesheets/application.css"
      }`)

        contextResult = await contextImport.context(mockRequest)
      })

      test('Should provide expected context', () => {
        expect(contextResult).toMatchObject({
          assetPath: '/public/assets',
          breadcrumbs: [],
          getAssetPath: expect.any(Function),
          navigation: [
            {
              current: true,
              text: 'Home',
              href: '/'
            },
            {
              current: false,
              text: 'About',
              href: '/about'
            }
          ],
          serviceName: 'trade-imports-ins-administration',
          serviceUrl: '/'
        })
      })

      describe('With valid asset path', () => {
        test('Should provide expected asset path', () => {
          expect(contextResult.getAssetPath('application.js')).toBe(
            '/public/application.js'
          )
        })
      })

      describe('With invalid asset path', () => {
        test('Should provide expected asset', () => {
          expect(contextResult.getAssetPath('an-image.png')).toBe(
            '/public/an-image.png'
          )
        })
      })
    })

    describe('The signed-in operator', () => {
      let contextImport

      beforeAll(async () => {
        contextImport = await import('./context.js')
      })

      const requestWithSession = (session) => ({
        path: '/',
        auth: { credentials: { sessionId: 'session-1' } },
        server: { app: { cache: { get: async () => session } } }
      })

      test('Should name the operator from their session', async () => {
        const { userSession } = await contextImport.context(
          requestWithSession({
            displayName: 'Ada Lovelace',
            email: 'ada@example.gov.uk'
          })
        )

        expect(userSession).toEqual({
          isAuthenticated: true,
          displayName: 'Ada Lovelace',
          email: 'ada@example.gov.uk'
        })
      })

      test('Should fall back to the operator email when their session holds no name', async () => {
        const { userSession } = await contextImport.context(
          requestWithSession({ email: 'ada@example.gov.uk' })
        )

        expect(userSession.displayName).toBe('ada@example.gov.uk')
      })

      test('Should report nobody signed in when the request carries no session', async () => {
        const { userSession } = await contextImport.context({ path: '/' })

        expect(userSession).toEqual({ isAuthenticated: false })
      })
    })

    describe('When Vite manifest file read fails', () => {
      const lines = []
      let contextImport
      let recording

      beforeAll(async () => {
        contextImport = await import('./context.js')
        const { createLogger } =
          await import('#/server/common/helpers/logging/logger.js')
        const { logDestination } =
          await import('#/server/plugins/logger-options.js')
        createLogger().level = 'info'
        recording = recordLogsWrittenTo(logDestination, lines)
      })

      afterAll(() => {
        recording.mockRestore()
      })

      beforeEach(async () => {
        mockReadFileSync.mockReturnValue(new Error('File not found'))

        await contextImport.context(mockRequest)
      })

      test('Should log the read failure with its cause and the manifest file name, without the path', () => {
        expect(lines).toEqual([
          {
            ...ECS_PLATFORM_FIELDS,
            'log.level': 'error',
            message:
              'Asset manifest could not be read, falling back to unhashed asset paths',
            error: {
              type: 'SyntaxError',
              message: expect.any(String),
              stack_trace: expect.stringMatching(/^SyntaxError: /)
            },
            tenant: { message: 'manifestName manifest.json' }
          }
        ])
      })
    })
  })

  describe('#context cache', () => {
    const mockRequest = { path: '/' }
    let contextResult

    describe('Vite manifest file cache', () => {
      let contextImport

      beforeAll(async () => {
        contextImport = await import('./context.js')
      })

      beforeEach(async () => {
        // Return JSON string
        mockReadFileSync.mockReturnValue(`{
        "application.js": "javascripts/application.js",
        "stylesheets/application.scss": "stylesheets/application.css"
      }`)

        contextResult = await contextImport.context(mockRequest)
      })

      test('Should read file', () => {
        expect(mockReadFileSync).toHaveBeenCalled()
      })

      test('Should use cache', () => {
        expect(mockReadFileSync).not.toHaveBeenCalled()
      })

      test('Should provide expected context', () => {
        expect(contextResult).toMatchObject({
          assetPath: '/public/assets',
          breadcrumbs: [],
          getAssetPath: expect.any(Function),
          navigation: [
            {
              current: true,
              text: 'Home',
              href: '/'
            },
            {
              current: false,
              text: 'About',
              href: '/about'
            }
          ],
          serviceName: 'trade-imports-ins-administration',
          serviceUrl: '/'
        })
      })
    })
  })
})
