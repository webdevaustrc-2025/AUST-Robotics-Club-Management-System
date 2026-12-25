export const ALLOWED_NOTIFICATION_TYPES = [
  'REGISTRATION_CONFIRMATION',
  'REGISTRATION_APPROVAL',
  'COMPETITION_COMPLETION',
  'RESULT_PUBLICATION',
  'CERTIFICATE_AVAILABILITY',
];

export const ALLOWED_NOTIFICATION_STATUSES = ['PENDING', 'QUEUED', 'SENT', 'FAILED'];

export const validateCreateNotification = (req, res, next) => {
  const { event_id, registration_id, notification_type, status, reference } = req.body;
  const errors = [];

  if (!event_id || Number.isNaN(Number(event_id))) {
    errors.push('event_id is required and must be a valid number.');
  }

  if (registration_id !== undefined && registration_id !== null && Number.isNaN(Number(registration_id))) {
    errors.push('registration_id must be a valid number if provided.');
  }

  if (!notification_type || typeof notification_type !== 'string') {
    errors.push('notification_type is required.');
  } else if (!ALLOWED_NOTIFICATION_TYPES.includes(notification_type)) {
    errors.push(`Invalid notification_type. Allowed: ${ALLOWED_NOTIFICATION_TYPES.join(', ')}`);
  }

  if (status && !ALLOWED_NOTIFICATION_STATUSES.includes(status)) {
    errors.push(`Invalid status. Allowed: ${ALLOWED_NOTIFICATION_STATUSES.join(', ')}`);
  }

  if (reference !== undefined && reference !== null && typeof reference !== 'string') {
    errors.push('reference must be a string if provided.');
  }

  if (errors.length > 0) {
    return res.status(400).json({ success: false, message: 'Validation failed', errors });
  }

  next();
};
