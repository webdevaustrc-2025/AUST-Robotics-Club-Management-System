import * as eventRepo from '../repositories/eventRepository.js'
import * as opsRepo from '../repositories/operationsRepository.js'
import {
  parseOptionalOperatorUserId,
  validateAttendanceStatus,
  validateEventInput,
  validateSessionInput,
  validateSessionStatus,
  validateStaffAssignmentInput,
  validateStaffStatus,
} from '../validators/operationsValidator.js'

function httpError(statusCode, message) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

function handlePgError(error) {
  if (error.code === '23505') {
    throw httpError(409, 'This record already exists.')
  }
  if (error.code === '23503') {
    throw httpError(409, 'Cannot complete this action because related records exist.')
  }
  throw error
}

async function ensureEventExists(eventId) {
  const event = await eventRepo.findEventById(eventId)
  if (!event) {
    throw httpError(404, 'Event not found.')
  }
  return event
}

async function ensureSessionExists(eventId, sessionId) {
  await ensureEventExists(eventId)
  const session = await opsRepo.findSessionById(eventId, sessionId)
  if (!session) {
    throw httpError(404, 'Event session not found.')
  }
  return session
}

// ---------- Events ----------

export async function createEvent(payload) {
  const data = validateEventInput(payload)
  try {
    return await eventRepo.createEvent(data)
  } catch (error) {
    handlePgError(error)
  }
}

export async function updateEvent(eventId, payload) {
  const existing = await ensureEventExists(eventId)
  const data = validateEventInput(payload, { existingEvent: existing })
  try {
    return await eventRepo.updateEvent(eventId, data)
  } catch (error) {
    handlePgError(error)
  }
}

// ---------- Segments Lookup ----------

export async function listSegments(eventId) {
  await ensureEventExists(eventId)
  return opsRepo.findSegmentsByEventId(eventId)
}

// ---------- Sessions ----------

export async function listSessions(eventId) {
  await ensureEventExists(eventId)
  return opsRepo.findSessionsByEventId(eventId)
}

export async function createSession(eventId, payload) {
  await ensureEventExists(eventId)
  const data = validateSessionInput(payload)

  if (data.segment_id !== null) {
    const seg = await opsRepo.findSegmentByIdAndEvent(data.segment_id, eventId)
    if (!seg) {
      throw httpError(400, 'Selected segment does not belong to this event.')
    }
  }

  try {
    return await opsRepo.createSession(eventId, data)
  } catch (error) {
    handlePgError(error)
  }
}

export async function updateSession(eventId, sessionId, payload) {
  const existing = await ensureSessionExists(eventId, sessionId)
  const data = validateSessionInput(payload, { existingSession: existing })

  if (data.segment_id !== null) {
    const seg = await opsRepo.findSegmentByIdAndEvent(data.segment_id, eventId)
    if (!seg) {
      throw httpError(400, 'Selected segment does not belong to this event.')
    }
  }

  try {
    return await opsRepo.updateSession(eventId, sessionId, data)
  } catch (error) {
    handlePgError(error)
  }
}

export async function setSessionStatus(eventId, sessionId, status) {
  await ensureSessionExists(eventId, sessionId)
  const normalized = validateSessionStatus(status)
  return opsRepo.updateSessionStatus(eventId, sessionId, normalized)
}

export async function deleteSession(eventId, sessionId) {
  const existing = await ensureSessionExists(eventId, sessionId)
  if (existing.attendance_count > 0) {
    throw httpError(
      409,
      `Cannot delete "${existing.name}" because ${existing.attendance_count} attendance record(s) exist. Set its status to CANCELLED instead.`,
    )
  }
  await opsRepo.deleteSession(eventId, sessionId)
  return { deleted: true, session_id: existing.session_id }
}

// ---------- Staff Assignment ----------

export async function listStaff(eventId) {
  await ensureEventExists(eventId)
  return opsRepo.findStaffByEventId(eventId)
}

export async function getStaffOptions(eventId) {
  await ensureEventExists(eventId)
  const [users, roles] = await Promise.all([
    opsRepo.findAssignableUsers(),
    opsRepo.findAssignableRoles(),
  ])
  return { users, roles }
}

export async function assignStaff(eventId, payload) {
  await ensureEventExists(eventId)
  const { user_id: userId, role_id: roleId } = validateStaffAssignmentInput(payload)

  const [user, role] = await Promise.all([
    opsRepo.findUserById(userId),
    opsRepo.findRoleById(roleId),
  ])
  if (!user) throw httpError(404, 'Selected user was not found in core_users.')
  if (!role) throw httpError(404, 'Selected role was not found in core_roles.')

  const existing = await opsRepo.findActiveStaffAssignmentByTriple(eventId, userId, roleId)
  if (existing && existing.status === 'ACTIVE') {
    throw httpError(409, 'This user is already actively assigned to that role for this event.')
  }

  try {
    return await opsRepo.assignStaff(eventId, userId, roleId)
  } catch (error) {
    handlePgError(error)
  }
}

export async function setStaffStatus(eventId, eventStaffId, status) {
  await ensureEventExists(eventId)
  const existing = await opsRepo.findStaffById(eventId, eventStaffId)
  if (!existing) {
    throw httpError(404, 'Staff assignment not found.')
  }
  const normalized = validateStaffStatus(status)
  return opsRepo.updateStaffStatus(eventId, eventStaffId, normalized)
}

// ---------- Attendance ----------

export async function getSessionAttendance(eventId, sessionId) {
  const session = await ensureSessionExists(eventId, sessionId)
  const [rows, staff] = await Promise.all([
    opsRepo.findAttendanceBySession(eventId, sessionId),
    opsRepo.findStaffByEventId(eventId),
  ])
  const activeOperators = staff.filter((s) => s.status === 'ACTIVE')
  return { session, participants: rows, operators: activeOperators }
}

async function resolveOperatorUserId(authenticatedUserId, fallbackOperatorUserId) {
  // Future Shared/Core auth middleware will populate req.user.user_id.
  // Until then, accept an optional explicitly selected operator_user_id from the UI.
  if (authenticatedUserId) return Number(authenticatedUserId)
  const parsed = parseOptionalOperatorUserId(fallbackOperatorUserId)
  if (parsed === null) return null
  const user = await opsRepo.findUserById(parsed)
  if (!user) {
    throw httpError(400, 'Selected operator user was not found.')
  }
  return parsed
}

export async function checkIn(eventId, sessionId, registrationId, { authUserId, operatorUserId }) {
  await ensureSessionExists(eventId, sessionId)
  const registration = await opsRepo.findRegistrationByIdAndEvent(registrationId, eventId)
  if (!registration) {
    throw httpError(404, 'Registration not found for this event.')
  }
  const resolvedOperator = await resolveOperatorUserId(authUserId, operatorUserId)
  return opsRepo.checkInParticipant({
    sessionId,
    registrationId,
    operatorUserId: resolvedOperator,
  })
}

export async function checkOut(eventId, sessionId, registrationId, { authUserId, operatorUserId }) {
  await ensureSessionExists(eventId, sessionId)
  const registration = await opsRepo.findRegistrationByIdAndEvent(registrationId, eventId)
  if (!registration) {
    throw httpError(404, 'Registration not found for this event.')
  }
  const resolvedOperator = await resolveOperatorUserId(authUserId, operatorUserId)
  return opsRepo.checkOutParticipant({
    sessionId,
    registrationId,
    operatorUserId: resolvedOperator,
  })
}

export async function setAttendanceStatus(
  eventId,
  sessionId,
  registrationId,
  { status, authUserId, operatorUserId },
) {
  await ensureSessionExists(eventId, sessionId)
  const registration = await opsRepo.findRegistrationByIdAndEvent(registrationId, eventId)
  if (!registration) {
    throw httpError(404, 'Registration not found for this event.')
  }
  const normalized = validateAttendanceStatus(status)
  const resolvedOperator = await resolveOperatorUserId(authUserId, operatorUserId)

  const now = new Date().toISOString()
  const checkedInAt = ['PRESENT', 'LATE', 'CHECKED_OUT'].includes(normalized) ? now : null
  const checkedOutAt = normalized === 'CHECKED_OUT' ? now : null

  return opsRepo.upsertAttendanceStatus({
    sessionId,
    registrationId,
    operatorUserId: resolvedOperator,
    status: normalized,
    checkedInAt,
    checkedOutAt,
  })
}
