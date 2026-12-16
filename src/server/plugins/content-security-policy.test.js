import { useAuthDisabledServer } from '#/test-helpers/use-auth-disabled-server.js'

describe('#contentSecurityPolicy', () => {
  const running = useAuthDisabledServer()

  test('Should set the CSP policy header', async () => {
    const resp = await running.server.inject({
      method: 'GET',
      url: '/'
    })

    expect(resp.headers['content-security-policy']).toBeDefined()
  })
})
