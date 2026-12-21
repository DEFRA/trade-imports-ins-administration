import { getTraceId } from '@defra/hapi-tracing'
import { plantsNotificationClient } from '#/server/common/clients/plants-notification-client.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { buildPagination } from '#/server/common/helpers/notifications-pagination.js'
import {
  deletedEveryNotificationFields,
  isDeletableReferenceList,
  isPastLastPage,
  operatorIdOf,
  requestedPageNumber
} from '#/server/common/helpers/notification-rules.js'

const NOTIFICATIONS_PATH = '/plants/notifications'

export const plantsNotificationsController = {
  async handler(request, h) {
    const traceId = getTraceId() ?? ''
    const pageZeroBased = requestedPageNumber(request.query) - 1

    const response = await plantsNotificationClient.getAllReferenceNumbers(
      traceId,
      { page: pageZeroBased }
    )

    const referenceNumbers = response?.content ?? []
    const totalElements = response?.totalElements ?? 0
    const totalPages = response?.totalPages ?? 0

    if (isPastLastPage({ totalElements, referenceNumbers })) {
      return h.redirect(NOTIFICATIONS_PATH)
    }

    return h.view('plants/notifications/index', {
      pageTitle: 'Plant notifications',
      heading: 'Plant notifications',
      breadcrumbs: [
        { text: 'Home', href: '/' },
        { text: 'Plant notifications' }
      ],
      notificationsPath: NOTIFICATIONS_PATH,
      referenceNumbers,
      totalElements,
      currentPage: (response?.page ?? 0) + 1,
      pagination: buildPagination(
        { page: response?.page ?? 0, totalPages },
        NOTIFICATIONS_PATH
      )
    })
  }
}

export const deletePlantsNotificationsController = {
  options: {
    payload: {
      parse: true,
      allow: 'application/json'
    }
  },
  async handler(request, h) {
    const referenceNumbers = request.payload

    if (!isDeletableReferenceList(referenceNumbers)) {
      return h
        .response({ message: 'Invalid payload' })
        .code(statusCodes.badRequest)
    }

    const traceId = getTraceId() ?? 'test-trace-id'
    await plantsNotificationClient.delete(
      referenceNumbers,
      traceId,
      await operatorIdOf(request)
    )

    return h.response().code(statusCodes.noContent)
  }
}

export const deleteAllPlantsNotificationsController = {
  async handler(request, h) {
    const traceId = getTraceId() ?? 'test-trace-id'
    const operatorId = await operatorIdOf(request)
    const { notificationsDeleted } = await plantsNotificationClient.deleteAll(
      traceId,
      operatorId
    )

    request.logger.info(
      deletedEveryNotificationFields({ notificationsDeleted, operatorId }),
      'Deleted every plant notification'
    )

    return h.response({ notificationsDeleted }).code(statusCodes.ok)
  }
}
