export const ELIGIBILITY_TYPES = ['PARTICIPATION', 'COMPLETION', 'WINNER', 'MERIT', 'SPECIAL']
export const CERTIFICATE_STATUSES = ['PENDING', 'ISSUED', 'AVAILABLE', 'DELIVERED', 'REVOKED']

function validationError(message) {
  const err = new Error(message)
  err.statusCode = 400
  return err
}

function parsePositiveId(value, label) {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) {
    throw validationError(`Invalid ${label}.`)
  }
  return id
}

export function validateEligibilityInput(payload) {
  const registrationId = parsePositiveId(payload?.registration_id, 'registration_id')
  const registrationSegmentId =
    payload?.registration_segment_id === undefined ||
    payload?.registration_segment_id === null ||
    payload?.registration_segment_id === ''
      ? null
      : parsePositiveId(payload.registration_segment_id, 'registration_segment_id')

  const eligibilityType = String(payload?.eligibility_type || 'PARTICIPATION').trim().toUpperCase()
  if (!ELIGIBILITY_TYPES.includes(eligibilityType)) {
    throw validationError(`eligibility_type must be one of: ${ELIGIBILITY_TYPES.join(', ')}.`)
  }

  const eligible = Boolean(payload?.eligible)
  const rawReason = payload?.reason !== undefined && payload?.reason !== null ? String(payload.reason).trim() : ''
  if (rawReason.length > 500) {
    throw validationError('reason must be 500 characters or fewer.')
  }

  return {
    registration_id: registrationId,
    registration_segment_id: registrationSegmentId,
    eligibility_type: eligibilityType,
    eligible,
    reason: rawReason || null,
  }
}

export function validateCreateCertificateInput(payload) {
  const eligibilityId = parsePositiveId(payload?.eligibility_id, 'eligibility_id')
  const status = String(payload?.status || 'ISSUED').trim().toUpperCase()
  if (!CERTIFICATE_STATUSES.includes(status)) {
    throw validationError(`status must be one of: ${CERTIFICATE_STATUSES.join(', ')}.`)
  }

  const positionOverride =
    payload?.position_snapshot !== undefined && payload?.position_snapshot !== null
      ? String(payload.position_snapshot).trim()
      : null
  if (positionOverride && positionOverride.length > 100) {
    throw validationError('position_snapshot must be 100 characters or fewer.')
  }

  return {
    eligibility_id: eligibilityId,
    status,
    position_snapshot: positionOverride || null,
  }
}

export function validateCertificateStatus(status) {
  const normalized = String(status || '').trim().toUpperCase()
  if (!CERTIFICATE_STATUSES.includes(normalized)) {
    throw validationError(`Certificate status must be one of: ${CERTIFICATE_STATUSES.join(', ')}.`)
  }
  return normalized
}
