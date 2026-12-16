import { tenantFields, userFields } from './logging/log-fields.js'

const FIRST_PAGE = 1

/**
 * The page a list request asks for, counted from one. Anything that is not a
 * whole number above zero asks for the first page.
 *
 * @param {{page?: string}} query
 * @returns {number}
 */
export const requestedPageNumber = (query) => {
  const parsed = Number.parseInt(query.page, 10)
  return Number.isFinite(parsed) && parsed > FIRST_PAGE - 1
    ? parsed
    : FIRST_PAGE
}

/**
 * Whether a list request landed beyond the last page of results that exist.
 *
 * @param {{totalElements: number, referenceNumbers: string[]}} page
 * @returns {boolean}
 */
export const isPastLastPage = ({ totalElements, referenceNumbers }) =>
  totalElements > 0 && referenceNumbers.length === 0

/**
 * Whether a delete payload is a list this service will act on.
 *
 * @param {unknown} payload
 * @returns {boolean}
 */
export const isDeletableReferenceList = (payload) =>
  Array.isArray(payload) &&
  payload.length > 0 &&
  payload.every((referenceNumber) => typeof referenceNumber === 'string')

/**
 * The operator the request is acting as, read from their session.
 *
 * @param {import('@hapi/hapi').Request} request
 * @returns {Promise<string>}
 */
export const operatorIdOf = async (request) => {
  const session = request.auth?.isAuthenticated
    ? await request.server.app.cache.get(request.auth.credentials.sessionId)
    : null

  return session?.crn ?? 'test-user-id'
}

export const deletedEveryNotificationFields = ({
  notificationsDeleted,
  operatorId
}) => ({
  ...tenantFields({ notificationsDeleted }),
  ...userFields({ userId: operatorId })
})
