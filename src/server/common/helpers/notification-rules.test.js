import {
  isDeletableReferenceList,
  isPastLastPage,
  operatorIdOf,
  requestedPageNumber
} from './notification-rules.js'

describe('#requestedPageNumber', () => {
  test.each([
    [{}, 1],
    [{ page: '1' }, 1],
    [{ page: '7' }, 7],
    [{ page: '0' }, 1],
    [{ page: '-3' }, 1],
    [{ page: 'two' }, 1],
    [{ page: '' }, 1],
    [{ page: '2.9' }, 2]
  ])('Should read %o as page %i', (query, expected) => {
    expect(requestedPageNumber(query)).toBe(expected)
  })
})

describe('#isPastLastPage', () => {
  test('Should say a page with no results is past the last one when results exist', () => {
    expect(isPastLastPage({ totalElements: 12, referenceNumbers: [] })).toBe(
      true
    )
  })

  test('Should say a page holding results is not past the last one', () => {
    expect(
      isPastLastPage({ totalElements: 12, referenceNumbers: ['GBN-AG-26-A'] })
    ).toBe(false)
  })

  test('Should say an empty page is not past the last one when there are no results at all', () => {
    expect(isPastLastPage({ totalElements: 0, referenceNumbers: [] })).toBe(
      false
    )
  })
})

describe('#isDeletableReferenceList', () => {
  test('Should accept a list of reference numbers', () => {
    expect(isDeletableReferenceList(['GBN-AG-26-A', '26-PLANTS'])).toBe(true)
  })

  test.each([
    ['an empty list', []],
    ['a list holding something that is not a reference number', ['A', 7]],
    ['a bare reference number', 'GBN-AG-26-A'],
    ['an object', { referenceNumbers: ['GBN-AG-26-A'] }],
    ['nothing', undefined],
    ['null', null]
  ])('Should refuse %s', (_description, payload) => {
    expect(isDeletableReferenceList(payload)).toBe(false)
  })
})

describe('#operatorIdOf', () => {
  const requestSignedInAs = (session) => ({
    auth: { isAuthenticated: true, credentials: { sessionId: 'session-1' } },
    server: { app: { cache: { get: async () => session } } }
  })

  test('Should read the operator from their session', async () => {
    expect(await operatorIdOf(requestSignedInAs({ crn: '1234567890' }))).toBe(
      '1234567890'
    )
  })

  test('Should reach no session cache when the request is not signed in', async () => {
    const reachedCache = []
    const request = {
      auth: { isAuthenticated: false },
      server: {
        app: {
          cache: {
            get: async () => {
              reachedCache.push('get')
              return { crn: '1234567890' }
            }
          }
        }
      }
    }

    await operatorIdOf(request)

    expect(reachedCache).toEqual([])
  })
})
