import crypto from 'crypto';
import {
  findQrByRegistrationId,
  findQrByToken,
  insertQrCode,
  updateQrStatus,
  findAllServiceTypes,
  insertServiceType,
  findEventServices,
  findEventServiceById,
  insertEventService,
  findUsageByServiceAndRegistration,
  insertServiceUsage,
  findUsageLogs,
} from '../repositories/qrServiceRepository.js';

export async function generateQrForRegistration({ registration_id, expires_at }) {
  const existing = await findQrByRegistrationId(registration_id);
  if (existing && existing.status === 'ACTIVE') {
    return existing;
  }

  const rawToken = `AUSTRC-${registration_id}-${crypto.randomBytes(12).toString('hex')}`;
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  return insertQrCode({
    registration_id,
    token: rawToken,
    token_hash: tokenHash,
    expires_at,
  });
}

export async function getQrByToken(token) {
  return findQrByToken(token);
}

export async function changeQrStatus(qrCodeId, status) {
  return updateQrStatus(qrCodeId, status);
}

export async function listServiceTypes() {
  return findAllServiceTypes();
}

export async function createServiceType(data) {
  return insertServiceType(data);
}

export async function listEventServices(eventId) {
  return findEventServices(eventId);
}

export async function createEventService(data) {
  return insertEventService(data);
}

export async function scanAndRedeemService({
  token,
  event_service_id,
  operator_user_id,
  notes,
}) {
  const qr = await findQrByToken(token);
  if (!qr) {
    return { ok: false, state: 'INVALID', message: 'QR code not found.' };
  }

  if (qr.status === 'REVOKED') {
    return { ok: false, state: 'REVOKED', message: 'This QR code has been revoked.' };
  }

  if (qr.status === 'EXPIRED' || (qr.expires_at && new Date(qr.expires_at) < new Date())) {
    return { ok: false, state: 'EXPIRED', message: 'This QR code has expired.' };
  }

  const eventService = await findEventServiceById(event_service_id);
  if (!eventService || !eventService.active) {
    return {
      ok: false,
      state: 'UNAUTHORIZED',
      message: 'Selected event service is invalid or inactive.',
    };
  }

  const previousUsages = await findUsageByServiceAndRegistration(
    event_service_id,
    qr.registration_id
  );

  if (!eventService.multi_use && previousUsages.length > 0) {
    return {
      ok: false,
      state: 'ALREADY_USED',
      message: `Single-use service "${eventService.name}" was already claimed.`,
      data: previousUsages[0],
    };
  }

  const nextSequence = previousUsages.length + 1;
  const usage = await insertServiceUsage({
    event_service_id,
    registration_id: qr.registration_id,
    qr_code_id: qr.qr_code_id,
    operator_user_id,
    usage_sequence: nextSequence,
    status: 'SUCCESS',
    result: 'GRANTED',
    notes,
  });

  return {
    ok: true,
    state: 'SUCCESS',
    message: `Service "${eventService.name}" granted (use #${nextSequence}).`,
    data: usage,
  };
}

export async function listUsageLogs(filters) {
  return findUsageLogs(filters);
}
