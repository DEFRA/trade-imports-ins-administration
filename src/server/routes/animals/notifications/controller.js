import { getTraceId } from '@defra/hapi-tracing'
import { notificationClient } from '#/server/common/clients/notification-client.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { buildPagination } from '#/server/common/helpers/notifications-pagination.js'
import {
  deletedEveryNotificationFields,
  isDeletableReferenceList,
  isPastLastPage,
  operatorIdOf,
  requestedPageNumber
} from '#/server/common/helpers/notification-rules.js'

const NOTIFICATIONS_PATH = '/animals/notifications'

export const notificationsController = {
  async handler(request, h) {
    const traceId = getTraceId() ?? ''
    const pageZeroBased = requestedPageNumber(request.query) - 1

    const response = await notificationClient.getAllReferenceNumbers(traceId, {
      page: pageZeroBased
    })

    const referenceNumbers = response?.content ?? []
    const totalElements = response?.totalElements ?? 0
    const totalPages = response?.totalPages ?? 0

    if (isPastLastPage({ totalElements, referenceNumbers })) {
      return h.redirect(NOTIFICATIONS_PATH)
    }

    return h.view('animals/notifications/index', {
      pageTitle: 'Notifications',
      heading: 'Notifications',
      breadcrumbs: [{ text: 'Home', href: '/' }, { text: 'Notifications' }],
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

export const deleteNotificationsController = {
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
    await notificationClient.delete(
      referenceNumbers,
      traceId,
      await operatorIdOf(request)
    )

    return h.response().code(statusCodes.noContent)
  }
}

export const deleteAllNotificationsController = {
  async handler(request, h) {
    const traceId = getTraceId() ?? 'test-trace-id'
    const operatorId = await operatorIdOf(request)
    const { notificationsDeleted } = await notificationClient.deleteAll(
      traceId,
      operatorId
    )

    request.logger.info(
      deletedEveryNotificationFields({ notificationsDeleted, operatorId }),
      'Deleted every animal notification'
    )

    return h.response({ notificationsDeleted }).code(statusCodes.ok)
  }
}
