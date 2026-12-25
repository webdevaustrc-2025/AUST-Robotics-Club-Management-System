const QR_STATUSES = ['ACTIVE', 'REVOKED', 'EXPIRED'];
const SERVICE_TYPE_STATUSES = ['ACTIVE', 'INACTIVE'];

export function validateGenerateQr(body = {}) {
  const errors = [];
  const registrationId = Number(body.registration_id);

  if (!body.registration_id || Number.isNaN(registrationId) || registrationId <= 0) {
    errors.push('Valid registration_id is required.');
  }

  if (body.expires_at && Number.isNaN(Date.parse(body.expires_at))) {
    errors.push('expires_at must be a valid ISO date string.');
  }

  return errors;
}

export function validateUpdateQrStatus(body = {}) {
  const errors = [];
  if (!body.status || !QR_STATUSES.includes(body.status)) {
    errors.push(`status must be one of: ${QR_STATUSES.join(', ')}.`);
  }
  return errors;
}

export function validateCreateServiceType(body = {}) {
  const errors = [];
  if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
    errors.push('Service type name is required.');
  }
  if (body.status && !SERVICE_TYPE_STATUSES.includes(body.status)) {
    errors.push(`status must be one of: ${SERVICE_TYPE_STATUSES.join(', ')}.`);
  }
  return errors;
}

export function validateCreateEventService(body = {}) {
  const errors = [];
  const eventId = Number(body.event_id);
  const serviceTypeId = Number(body.service_type_id);

  if (!body.event_id || Number.isNaN(eventId) || eventId <= 0) {
    errors.push('Valid event_id is required.');
  }
  if (!body.service_type_id || Number.isNaN(serviceTypeId) || serviceTypeId <= 0) {
    errors.push('Valid service_type_id is required.');
  }
  if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
    errors.push('Event service name is required.');
  }
  return errors;
}

export function validateScanService(body = {}) {
  const errors = [];
  const eventServiceId = Number(body.event_service_id);

  if (!body.token || typeof body.token !== 'string' || !body.token.trim()) {
    errors.push('QR token is required.');
  }
  if (!body.event_service_id || Number.isNaN(eventServiceId) || eventServiceId <= 0) {
    errors.push('Valid event_service_id is required.');
  }
  return errors;
}
