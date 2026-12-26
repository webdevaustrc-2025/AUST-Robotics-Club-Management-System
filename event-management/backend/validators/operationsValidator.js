export const EVENT_STATUSES = ['DRAFT', 'PUBLISHED', 'OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED']
export const SESSION_STATUSES = ['SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED']
export const STAFF_STATUSES = ['ACTIVE', 'REMOVED']
export const ATTENDANCE_STATUSES = ['PRESENT', 'LATE', 'CHECKED_OUT', 'ABSENT', 'EXCUSED']

function validationError(message) {
  const err = new Error(message)
  err.statusCode = 400
  return err
}

function parseOptionalString(value, maxLen, fieldLabel) {
  if (value === undefined || value === null) return null
  const trimmed = String(value).trim()
  if (!trimmed) return null
  if (trimmed.length > maxLen) {
    throw validationError(`${fieldLabel} must be ${maxLen} characters or fewer.`)
  }
  return trimmed
}

function parseOptionalTimestamp(value, fieldLabel) {
  if (value === undefined || value === null || String(value).trim() === '') return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw validationError(`${fieldLabel} must be a valid date/time.`)
  }
  return date.toISOString()
}

function parsePositiveId(value, fieldLabel) {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) {
    throw validationError(`Invalid ${fieldLabel}.`)
  }
  return id
}

export function validateEventInput(payload, { existingEvent = null } = {}) {
  const name = String(payload?.name ?? existingEvent?.name ?? '').trim()
  if (!name) {
    throw validationError('Event name is required.')
  }
  if (name.length > 255) {
    throw validationError('Event name must be 255 characters or fewer.')
  }

  const description =
    payload?.description !== undefined
      ? parseOptionalString(payload.description, 10000, 'Description')
      : existingEvent?.description ?? null

  const eventType =
    payload?.event_type !== undefined
      ? parseOptionalString(payload.event_type, 100, 'Event type')
      : existingEvent?.event_type ?? null

  const venue =
    payload?.venue !== undefined
      ? parseOptionalString(payload.venue, 255, 'Venue')
      : existingEvent?.venue ?? null

  const organizerReference =
    payload?.organizer_reference !== undefined
      ? parseOptionalString(payload.organizer_reference, 255, 'Organizer reference')
      : existingEvent?.organizer_reference ?? null

  const startAt =
    payload?.start_at !== undefined
      ? parseOptionalTimestamp(payload.start_at, 'Start date/time')
      : existingEvent?.start_at ?? null

  const endAt =
    payload?.end_at !== undefined
      ? parseOptionalTimestamp(payload.end_at, 'End date/time')
      : existingEvent?.end_at ?? null

  if (startAt && endAt && new Date(endAt) < new Date(startAt)) {
    throw validationError('End date/time cannot be earlier than start date/time.')
  }

  const registrationOpenAt =
    payload?.registration_open_at !== undefined
      ? parseOptionalTimestamp(payload.registration_open_at, 'Registration open date/time')
      : existingEvent?.registration_open_at ?? null

  const registrationCloseAt =
    payload?.registration_close_at !== undefined
      ? parseOptionalTimestamp(payload.registration_close_at, 'Registration close date/time')
      : existingEvent?.registration_close_at ?? null

  if (registrationOpenAt && registrationCloseAt && new Date(registrationCloseAt) < new Date(registrationOpenAt)) {
    throw validationError('Registration close time cannot be earlier than registration open time.')
  }

  const status = String(payload?.status ?? existingEvent?.status ?? 'DRAFT').trim().toUpperCase()
  if (!EVENT_STATUSES.includes(status)) {
    throw validationError(`status must be one of: ${EVENT_STATUSES.join(', ')}.`)
  }

  const configuration =
    payload?.configuration !== undefined ? payload.configuration : existingEvent?.configuration ?? null

  if (configuration !== null && (typeof configuration !== 'object' || Array.isArray(configuration))) {
    throw validationError('configuration must be a JSON object.')
  }

  return {
    name,
    description,
    event_type: eventType,
    venue,
    start_at: startAt,
    end_at: endAt,
    registration_open_at: registrationOpenAt,
    registration_close_at: registrationCloseAt,
    status,
    organizer_reference: organizerReference,
    configuration,
  }
}

export function validateSessionInput(payload, { existingSession = null } = {}) {
  const name = String(payload?.name ?? existingSession?.name ?? '').trim()
  if (!name) {
    throw validationError('Session name is required.')
  }
  if (name.length > 200) {
    throw validationError('Session name must be 200 characters or fewer.')
  }

  let segmentId = existingSession?.segment_id ?? null
  if (payload?.segment_id !== undefined) {
    segmentId =
      payload.segment_id === null || payload.segment_id === ''
        ? null
        : parsePositiveId(payload.segment_id, 'segment_id')
  }

  const startAt =
    payload?.start_at !== undefined
      ? parseOptionalTimestamp(payload.start_at, 'Session start time')
      : existingSession?.start_at ?? null

  const endAt =
    payload?.end_at !== undefined
      ? parseOptionalTimestamp(payload.end_at, 'Session end time')
      : existingSession?.end_at ?? null

  if (startAt && endAt && new Date(endAt) < new Date(startAt)) {
    throw validationError('Session end time cannot be earlier than session start time.')
  }

  const status = String(payload?.status ?? existingSession?.status ?? 'SCHEDULED').trim().toUpperCase()
  if (!SESSION_STATUSES.includes(status)) {
    throw validationError(`Session status must be one of: ${SESSION_STATUSES.join(', ')}.`)
  }

  return {
    name,
    segment_id: segmentId,
    start_at: startAt,
    end_at: endAt,
    status,
  }
}

export function validateSessionStatus(status) {
  const normalized = String(status || '').trim().toUpperCase()
  if (!SESSION_STATUSES.includes(normalized)) {
    throw validationError(`Session status must be one of: ${SESSION_STATUSES.join(', ')}.`)
  }
  return normalized
}

export function validateStaffAssignmentInput(payload) {
  return {
    user_id: parsePositiveId(payload?.user_id, 'user_id'),
    role_id: parsePositiveId(payload?.role_id, 'role_id'),
  }
}

export function validateStaffStatus(status) {
  const normalized = String(status || '').trim().toUpperCase()
  if (!STAFF_STATUSES.includes(normalized)) {
    throw validationError(`Staff status must be one of: ${STAFF_STATUSES.join(', ')}.`)
  }
  return normalized
}

export function validateAttendanceStatus(status) {
  const normalized = String(status || '').trim().toUpperCase()
  if (!ATTENDANCE_STATUSES.includes(normalized)) {
    throw validationError(`Attendance status must be one of: ${ATTENDANCE_STATUSES.join(', ')}.`)
  }
  return normalized
}

export function parseOptionalOperatorUserId(value) {
  if (value === undefined || value === null || value === '') return null
  return parsePositiveId(value, 'operator_user_id')
}
