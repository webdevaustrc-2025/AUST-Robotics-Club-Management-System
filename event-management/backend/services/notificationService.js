import * as notificationRepository from '../repositories/notificationRepository.js';

export const triggerNotificationEvent = async (payload) => {
  return notificationRepository.insertNotificationEvent({
    registration_id: payload.registration_id ?? null,
    event_id: Number(payload.event_id),
    message_id: payload.message_id ?? null,
    notification_type: payload.notification_type,
    status: payload.status || 'PENDING',
    reference: payload.reference ?? null,
  });
};

export const listNotificationEvents = async (filters) => {
  return notificationRepository.findNotificationEvents(filters);
};

export const getNotificationEventById = async (id) => {
  return notificationRepository.findNotificationEventById(id);
};

// Shared/Core ইমেইল সিস্টেম পরে message_id ও status আপডেট করার জন্য এটি ব্যবহার করবে
export const linkMessageAndUpdateStatus = async (id, { status, message_id = null }) => {
  return notificationRepository.updateNotificationStatus(id, { status, message_id });
};
