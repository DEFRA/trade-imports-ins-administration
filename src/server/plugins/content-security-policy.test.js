import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'

const HTML_PATH = '/test-only/html'
const CSS_PATH = '/test-only/css'

const expectedPolicy = [
  "base-uri 'self'",
  "connect-src 'self' wss data: https://www.google.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  "default-src 'self'",
  "font-src 'self' data:",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'frame-src https://www.googletagmanager.com',
  "img-src 'self' data:",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "script-src 'self' 'sha256-GUQ5ad8JK5KmEWmROf3LZd9ge94daqNvd8xy9YS1iDw=' https://*.googletagmanager.com https://*.google-analytics.com",
  "style-src 'self'",
  "worker-src 'self'"
].join(';')

describe('#contentSecurityPolicy', () => {
  const running = useAuthDisabledServer()

  beforeAll(() => {
    running.server.route([
      {
        method: 'GET',
        path: HTML_PATH,
        options: { auth: false },
        handler: (_request, h) => h.response('<p>page</p>').type('text/html')
      },
      {
        method: 'GET',
        path: CSS_PATH,
        options: { auth: false },
        handler: (_request, h) => h.response('p {}').type('text/css')
      }
    ])
  })

  test('sets the whole policy on a response with no content type yet', async () => {
    const response = await running.server.inject({
      method: 'GET',
      url: '/health'
    })

    expect(response.headers['content-security-policy']).toBe(expectedPolicy)
  })

  test('sets the whole policy on an HTML response', async () => {
    const response = await running.server.inject({
      method: 'GET',
      url: HTML_PATH
    })

    expect(response.headers['content-security-policy']).toBe(expectedPolicy)
  })

  test('sets no policy on a response that is not HTML', async () => {
    const response = await running.server.inject({
      method: 'GET',
      url: CSS_PATH
    })

    expect(Object.keys(response.headers)).not.toContain(
      'content-security-policy'
    )
  })

  test('sets no policy on an OPTIONS request', async () => {
    const response = await running.server.inject({
      method: 'OPTIONS',
      url: HTML_PATH
    })

    expect(Object.keys(response.headers)).not.toContain(
      'content-security-policy'
    )
  })
})
