import { afterAll, beforeEach, vi } from 'vitest'
import createFetchMock from 'vitest-fetch-mock'

import { ecsLine } from '#/test-helpers/ecs-log-lines.js'

const fetchMock = createFetchMock(vi)

/**
 * Fakes the network for a describe, so the real clients run and a test reads
 * the requests that reached it. Call it inside the describe.
 *
 * `answerWith` takes a function of the request and returns what the network
 * answers; `calls` lists each request's method and URL in the order they were
 * made; `payloadOf` reads one request's JSON body; `bodyOf` reads one request's body; `headerOf` reads one of its headers.
 *
 * @returns {{answerWith: (answerFor: (request: Request) => unknown) => void, calls: () => {method: string, url: string}[], payloadOf: (index: number) => Promise<unknown>, bodyOf: (index: number) => ReadableStream | null, headerOf: (index: number, name: string) => string | null}}
 */
export const useBackendAnswers = () => {
  fetchMock.enableMocks()

  beforeEach(() => {
    fetchMock.resetMocks()
  })

  afterAll(() => {
    fetchMock.disableMocks()
  })

  return {
    answerWith: (answerFor) => fetchMock.mockResponse(answerFor),
    calls: () =>
      fetchMock
        .requests()
        .map(({ method, url }) => ({ method, url: url.toString() })),
    payloadOf: (index) => fetchMock.requests()[index].json(),
    bodyOf: (index) => fetchMock.requests()[index].body,
    headerOf: (index, name) => fetchMock.requests()[index].headers.get(name)
  }
}

/**
 * What the network answers with a JSON body and 200.
 *
 * @param {unknown} value - the body, serialised as JSON
 * @returns {{body: string, status: number, headers: Record<string, string>}}
 */
export const servesJson = (value) => ({
  body: JSON.stringify(value),
  status: 200,
  headers: { 'Content-Type': 'application/json' }
})

/**
 * What the network answers when the service it fronts refuses the call.
 *
 * @param {number} status
 * @param {string} statusText
 * @returns {{body: string, status: number, statusText: string}}
 */
export const refuses = (status, statusText) => ({
  body: '',
  status,
  statusText
})

export const notOkAnswerLine = ({
  level,
  message,
  status,
  tenantMessage,
  ...fields
}) =>
  ecsLine({
    level,
    message,
    fields: {
      http: { response: { status_code: status } },
      ...fields,
      tenant: { message: tenantMessage }
    }
  })
