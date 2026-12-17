import { urlUnder } from './url-under.js'

describe('#urlUnder', () => {
  test.each([
    ['http://auth.test', 'http://auth.test/sessions/checks'],
    ['http://auth.test/', 'http://auth.test/sessions/checks'],
    ['http://proxy.test/base/', 'http://proxy.test/base/sessions/checks']
  ])(
    'Should put the path under %s with one slash between them',
    (baseUrl, url) => {
      expect(urlUnder(baseUrl, '/sessions/checks')).toBe(url)
    }
  )
})
