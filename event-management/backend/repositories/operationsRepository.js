import pool from '../../../shared-features/backend/database/db.js'

// ---------- Segments (read-only lookup) ----------

export async function findSegmentsByEventId(eventId) {
  const { rows } = await pool.query(
    `
    SELECT segment_id, event_id, segment_code, name, status
    FROM evt_event_segments
    WHERE event_id = $1
    ORDER BY name ASC, segment_id ASC
    `,
    [eventId],
  )
  return rows
}

export async function findSegmentByIdAndEvent(segmentId, eventId) {
  const { rows } = await pool.query(
    `
    SELECT segment_id, event_id, name, status
    FROM evt_event_segments
    WHERE segment_id = $1 AND event_id = $2
    `,
    [segmentId, eventId],
  )
  return rows[0] || null
}

// ---------- Sessions (evt_event_sessions) ----------

export async function findSessionsByEventId(eventId) {
  const { rows } = await pool.query(
    `
    SELECT
      s.session_id,
      s.event_id,
      s.segment_id,
      seg.name AS segment_name,
      seg.segment_code,
      s.name,
      s.start_at,
      s.end_at,
      s.status,
      s.created_at,
      s.updated_at,
      COALESCE(att.attendance_count, 0)::int AS attendance_count,
      COALESCE(att.present_count, 0)::int AS present_count,
      COALESCE(att.checked_out_count, 0)::int AS checked_out_count
    FROM evt_event_sessions s
    LEFT JOIN evt_event_segments seg ON seg.segment_id = s.segment_id
    LEFT JOIN (
      SELECT
        session_id,
        COUNT(*) AS attendance_count,
        COUNT(*) FILTER (WHERE status IN ('PRESENT', 'LATE')) AS present_count,
        COUNT(*) FILTER (WHERE status = 'CHECKED_OUT') AS checked_out_count
      FROM evt_attendance
      GROUP BY session_id
    ) att ON att.session_id = s.session_id
    WHERE s.event_id = $1
    ORDER BY s.start_at ASC NULLS LAST, s.session_id ASC
    `,
    [eventId],
  )
  return rows
}

export async function findSessionById(eventId, sessionId) {
  const { rows } = await pool.query(
    `
    SELECT
      s.session_id,
      s.event_id,
      s.segment_id,
      seg.name AS segment_name,
      seg.segment_code,
      s.name,
      s.start_at,
      s.end_at,
      s.status,
      s.created_at,
      s.updated_at,
      COALESCE((SELECT COUNT(*) FROM evt_attendance a WHERE a.session_id = s.session_id), 0)::int AS attendance_count
    FROM evt_event_sessions s
    LEFT JOIN evt_event_segments seg ON seg.segment_id = s.segment_id
    WHERE s.event_id = $1 AND s.session_id = $2
    `,
    [eventId, sessionId],
  )
  return rows[0] || null
}

export async function createSession(eventId, data) {
  const { rows } = await pool.query(
    `
    INSERT INTO evt_event_sessions (event_id, segment_id, name, start_at, end_at, status)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING session_id
    `,
    [eventId, data.segment_id, data.name, data.start_at, data.end_at, data.status],
  )
  return findSessionById(eventId, rows[0].session_id)
}

export async function updateSession(eventId, sessionId, data) {
  const { rows } = await pool.query(
    `
    UPDATE evt_event_sessions
    SET
      segment_id = $3,
      name = $4,
      start_at = $5,
      end_at = $6,
      status = $7
    WHERE event_id = $1 AND session_id = $2
    RETURNING session_id
    `,
    [eventId, sessionId, data.segment_id, data.name, data.start_at, data.end_at, data.status],
  )
  if (!rows[0]) return null
  return findSessionById(eventId, rows[0].session_id)
}

export async function updateSessionStatus(eventId, sessionId, status) {
  const { rows } = await pool.query(
    `
    UPDATE evt_event_sessions
    SET status = $3
    WHERE event_id = $1 AND session_id = $2
    RETURNING session_id
    `,
    [eventId, sessionId, status],
  )
  if (!rows[0]) return null
  return findSessionById(eventId, rows[0].session_id)
}

export async function deleteSession(eventId, sessionId) {
  const { rowCount } = await pool.query(
    'DELETE FROM evt_event_sessions WHERE event_id = $1 AND session_id = $2',
    [eventId, sessionId],
  )
  return rowCount > 0
}

// ---------- Staff Assignment (evt_event_staff) ----------

export async function findStaffByEventId(eventId) {
  const { rows } = await pool.query(
    `
    SELECT
      es.event_staff_id,
      es.event_id,
      es.user_id,
      es.role_id,
      es.status,
      es.assigned_at,
      es.removed_at,
      es.created_at,
      es.updated_at,
      u.email,
      u.status AS user_status,
      p.full_name,
      r.role_key,
      r.role_name,
      r.module_scope
    FROM evt_event_staff es
    JOIN core_users u ON u.user_id = es.user_id
    LEFT JOIN core_user_profiles p ON p.user_id = u.user_id
    JOIN core_roles r ON r.role_id = es.role_id
    WHERE es.event_id = $1
    ORDER BY
      CASE WHEN es.status = 'ACTIVE' THEN 0 ELSE 1 END,
      es.assigned_at DESC,
      es.event_staff_id DESC
    `,
    [eventId],
  )
  return rows
}

export async function findStaffById(eventId, eventStaffId) {
  const { rows } = await pool.query(
    `
    SELECT
      es.event_staff_id,
      es.event_id,
      es.user_id,
      es.role_id,
      es.status,
      es.assigned_at,
      es.removed_at,
      es.created_at,
      es.updated_at,
      u.email,
      u.status AS user_status,
      p.full_name,
      r.role_key,
      r.role_name,
      r.module_scope
    FROM evt_event_staff es
    JOIN core_users u ON u.user_id = es.user_id
    LEFT JOIN core_user_profiles p ON p.user_id = u.user_id
    JOIN core_roles r ON r.role_id = es.role_id
    WHERE es.event_id = $1 AND es.event_staff_id = $2
    `,
    [eventId, eventStaffId],
  )
  return rows[0] || null
}

export async function findActiveStaffAssignmentByTriple(eventId, userId, roleId) {
  const { rows } = await pool.query(
    `
    SELECT *
    FROM evt_event_staff
    WHERE event_id = $1 AND user_id = $2 AND role_id = $3
    `,
    [eventId, userId, roleId],
  )
  return rows[0] || null
}

export async function findAssignableUsers() {
  const { rows } = await pool.query(`
    SELECT
      u.user_id,
      u.email,
      u.status,
      p.full_name
    FROM core_users u
    LEFT JOIN core_user_profiles p ON p.user_id = u.user_id
    ORDER BY COALESCE(p.full_name, u.email) ASC, u.user_id ASC
  `)
  return rows
}

export async function findAssignableRoles() {
  const { rows } = await pool.query(`
    SELECT
      role_id,
      role_key,
      role_name,
      module_scope,
      status
    FROM core_roles
    WHERE status = 'ACTIVE'
    ORDER BY role_name ASC, role_id ASC
  `)
  return rows
}

export async function findUserById(userId) {
  const { rows } = await pool.query('SELECT user_id, email, status FROM core_users WHERE user_id = $1', [userId])
  return rows[0] || null
}

export async function findRoleById(roleId) {
  const { rows } = await pool.query('SELECT role_id, role_key, role_name, status FROM core_roles WHERE role_id = $1', [roleId])
  return rows[0] || null
}

export async function assignStaff(eventId, userId, roleId) {
  const { rows } = await pool.query(
    `
    INSERT INTO evt_event_staff (event_id, user_id, role_id, status, assigned_at, removed_at)
    VALUES ($1, $2, $3, 'ACTIVE', CURRENT_TIMESTAMP, NULL)
    ON CONFLICT (event_id, user_id, role_id)
    DO UPDATE SET
      status = 'ACTIVE',
      assigned_at = CURRENT_TIMESTAMP,
      removed_at = NULL
    RETURNING event_staff_id
    `,
    [eventId, userId, roleId],
  )
  return findStaffById(eventId, rows[0].event_staff_id)
}

export async function updateStaffStatus(eventId, eventStaffId, status) {
  const { rows } = await pool.query(
    `
    UPDATE evt_event_staff
    SET
      status = $3,
      removed_at = CASE WHEN $3 = 'REMOVED' THEN CURRENT_TIMESTAMP ELSE NULL END,
      assigned_at = CASE WHEN $3 = 'ACTIVE' THEN CURRENT_TIMESTAMP ELSE assigned_at END
    WHERE event_id = $1 AND event_staff_id = $2
    RETURNING event_staff_id
    `,
    [eventId, eventStaffId, status],
  )
  if (!rows[0]) return null
  return findStaffById(eventId, rows[0].event_staff_id)
}

// ---------- Attendance (evt_attendance) ----------

export async function findRegistrationByIdAndEvent(registrationId, eventId) {
  const { rows } = await pool.query(
    `
    SELECT registration_id, event_id, registration_number, status
    FROM evt_registrations
    WHERE registration_id = $1 AND event_id = $2
    `,
    [registrationId, eventId],
  )
  return rows[0] || null
}

export async function findAttendanceBySession(eventId, sessionId) {
  const { rows } = await pool.query(
    `
    SELECT
      r.registration_id,
      r.registration_number,
      r.status AS registration_status,
      p.participant_id,
      p.participant_identifier,
      p.display_name_snapshot,
      p.email_snapshot,
      p.phone_snapshot,
      a.attendance_id,
      a.session_id,
      a.operator_user_id,
      op_u.email AS operator_email,
      op_p.full_name AS operator_name,
      a.checked_in_at,
      a.checked_out_at,
      a.status AS attendance_status,
      a.updated_at AS attendance_updated_at
    FROM evt_registrations r
    JOIN evt_participants p ON p.participant_id = r.participant_id
    LEFT JOIN evt_attendance a
      ON a.registration_id = r.registration_id AND a.session_id = $2
    LEFT JOIN core_users op_u ON op_u.user_id = a.operator_user_id
    LEFT JOIN core_user_profiles op_p ON op_p.user_id = a.operator_user_id
    WHERE r.event_id = $1
    ORDER BY p.display_name_snapshot ASC, r.registration_id ASC
    `,
    [eventId, sessionId],
  )
  return rows
}

export async function findAttendanceRecord(sessionId, registrationId) {
  const { rows } = await pool.query(
    `
    SELECT
      a.*,
      op_u.email AS operator_email,
      op_p.full_name AS operator_name
    FROM evt_attendance a
    LEFT JOIN core_users op_u ON op_u.user_id = a.operator_user_id
    LEFT JOIN core_user_profiles op_p ON op_p.user_id = a.operator_user_id
    WHERE a.session_id = $1 AND a.registration_id = $2
    `,
    [sessionId, registrationId],
  )
  return rows[0] || null
}

export async function checkInParticipant({ sessionId, registrationId, operatorUserId }) {
  await pool.query(
    `
    INSERT INTO evt_attendance (
      session_id, registration_id, operator_user_id, checked_in_at, checked_out_at, status
    )
    VALUES ($1, $2, $3, CURRENT_TIMESTAMP, NULL, 'PRESENT')
    ON CONFLICT (session_id, registration_id)
    DO UPDATE SET
      operator_user_id = COALESCE(EXCLUDED.operator_user_id, evt_attendance.operator_user_id),
      checked_in_at = COALESCE(evt_attendance.checked_in_at, CURRENT_TIMESTAMP),
      checked_out_at = NULL,
      status = 'PRESENT'
    `,
    [sessionId, registrationId, operatorUserId],
  )
  return findAttendanceRecord(sessionId, registrationId)
}

export async function checkOutParticipant({ sessionId, registrationId, operatorUserId }) {
  await pool.query(
    `
    INSERT INTO evt_attendance (
      session_id, registration_id, operator_user_id, checked_in_at, checked_out_at, status
    )
    VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'CHECKED_OUT')
    ON CONFLICT (session_id, registration_id)
    DO UPDATE SET
      operator_user_id = COALESCE(EXCLUDED.operator_user_id, evt_attendance.operator_user_id),
      checked_in_at = COALESCE(evt_attendance.checked_in_at, CURRENT_TIMESTAMP),
      checked_out_at = CURRENT_TIMESTAMP,
      status = 'CHECKED_OUT'
    `,
    [sessionId, registrationId, operatorUserId],
  )
  return findAttendanceRecord(sessionId, registrationId)
}

export async function upsertAttendanceStatus({
  sessionId,
  registrationId,
  operatorUserId,
  status,
  checkedInAt,
  checkedOutAt,
}) {
  await pool.query(
    `
    INSERT INTO evt_attendance (
      session_id, registration_id, operator_user_id, checked_in_at, checked_out_at, status
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    ON CONFLICT (session_id, registration_id)
    DO UPDATE SET
      operator_user_id = COALESCE(EXCLUDED.operator_user_id, evt_attendance.operator_user_id),
      checked_in_at = COALESCE(EXCLUDED.checked_in_at, evt_attendance.checked_in_at),
      checked_out_at = CASE
        WHEN EXCLUDED.status = 'CHECKED_OUT' THEN COALESCE(EXCLUDED.checked_out_at, CURRENT_TIMESTAMP)
        WHEN EXCLUDED.status IN ('ABSENT', 'EXCUSED') THEN NULL
        ELSE evt_attendance.checked_out_at
      END,
      status = EXCLUDED.status
    `,
    [sessionId, registrationId, operatorUserId, checkedInAt, checkedOutAt, status],
  )
  return findAttendanceRecord(sessionId, registrationId)
}
