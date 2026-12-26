import * as service from '../services/operationsService.js'

function parseId(value, name = 'id') {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error(`Invalid ${name}.`)
    err.statusCode = 400
    throw err
  }
  return id
}

function handleError(res, error) {
  const status = error.statusCode || 500
  if (status >= 500) {
    console.error('[EventOperationsError]', error)
  }
  res.status(status).json({
    error: status >= 500 ? 'Internal server error.' : error.message,
  })
}

/**
 * Deferred Shared/Core Auth integration hook:
 * Once global authentication/RBAC middleware attaches `req.user`,
 * this automatically attributes operator actions to the signed-in user.
 */
function getAuthUserId(req) {
  return req.user?.user_id || null
}

// ---------- Events ----------

export async function createEvent(req, res) {
  try {
    const event = await service.createEvent(req.body || {})
    res.status(201).json({ event })
  } catch (error) {
    handleError(res, error)
  }
}

export async function updateEvent(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const event = await service.updateEvent(eventId, req.body || {})
    res.json({ event })
  } catch (error) {
    handleError(res, error)
  }
}

// ---------- Segments ----------

export async function listSegments(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const segments = await service.listSegments(eventId)
    res.json({ segments })
  } catch (error) {
    handleError(res, error)
  }
}

// ---------- Sessions ----------

export async function listSessions(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const sessions = await service.listSessions(eventId)
    res.json({ sessions })
  } catch (error) {
    handleError(res, error)
  }
}

export async function createSession(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const session = await service.createSession(eventId, req.body || {})
    res.status(201).json({ session })
  } catch (error) {
    handleError(res, error)
  }
}

export async function updateSession(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const sessionId = parseId(req.params.sessionId, 'sessionId')
    const session = await service.updateSession(eventId, sessionId, req.body || {})
    res.json({ session })
  } catch (error) {
    handleError(res, error)
  }
}

export async function setSessionStatus(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const sessionId = parseId(req.params.sessionId, 'sessionId')
    const session = await service.setSessionStatus(eventId, sessionId, req.body?.status)
    res.json({ session })
  } catch (error) {
    handleError(res, error)
  }
}

export async function deleteSession(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const sessionId = parseId(req.params.sessionId, 'sessionId')
    const result = await service.deleteSession(eventId, sessionId)
    res.json(result)
  } catch (error) {
    handleError(res, error)
  }
}

// ---------- Staff Assignment ----------

export async function listStaff(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const staff = await service.listStaff(eventId)
    res.json({ staff })
  } catch (error) {
    handleError(res, error)
  }
}

export async function getStaffOptions(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const options = await service.getStaffOptions(eventId)
    res.json(options)
  } catch (error) {
    handleError(res, error)
  }
}

export async function assignStaff(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const staffMember = await service.assignStaff(eventId, req.body || {})
    res.status(201).json({ staffMember })
  } catch (error) {
    handleError(res, error)
  }
}

export async function setStaffStatus(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const eventStaffId = parseId(req.params.eventStaffId, 'eventStaffId')
    const staffMember = await service.setStaffStatus(eventId, eventStaffId, req.body?.status)
    res.json({ staffMember })
  } catch (error) {
    handleError(res, error)
  }
}

// ---------- Attendance ----------

export async function getSessionAttendance(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const sessionId = parseId(req.params.sessionId, 'sessionId')
    const data = await service.getSessionAttendance(eventId, sessionId)
    res.json(data)
  } catch (error) {
    handleError(res, error)
  }
}

export async function checkIn(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const sessionId = parseId(req.params.sessionId, 'sessionId')
    const registrationId = parseId(req.body?.registration_id, 'registration_id')
    const attendance = await service.checkIn(eventId, sessionId, registrationId, {
      authUserId: getAuthUserId(req),
      operatorUserId: req.body?.operator_user_id,
    })
    res.json({ attendance })
  } catch (error) {
    handleError(res, error)
  }
}

export async function checkOut(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const sessionId = parseId(req.params.sessionId, 'sessionId')
    const registrationId = parseId(req.body?.registration_id, 'registration_id')
    const attendance = await service.checkOut(eventId, sessionId, registrationId, {
      authUserId: getAuthUserId(req),
      operatorUserId: req.body?.operator_user_id,
    })
    res.json({ attendance })
  } catch (error) {
    handleError(res, error)
  }
}

export async function setAttendanceStatus(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const sessionId = parseId(req.params.sessionId, 'sessionId')
    const registrationId = parseId(req.params.registrationId, 'registrationId')
    const attendance = await service.setAttendanceStatus(eventId, sessionId, registrationId, {
      status: req.body?.status,
      authUserId: getAuthUserId(req),
      operatorUserId: req.body?.operator_user_id,
    })
    res.json({ attendance })
  } catch (error) {
    handleError(res, error)
  }
}
