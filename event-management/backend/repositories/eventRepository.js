import pool from '../../../shared-features/backend/database/db.js'

export async function findAllEvents() {
  const { rows } = await pool.query(`
    SELECT
      e.event_id,
      e.name,
      e.description,
      e.event_type,
      e.venue,
      e.start_at,
      e.end_at,
      e.registration_open_at,
      e.registration_close_at,
      e.status,
      e.organizer_reference,
      e.created_at,
      e.updated_at,
      COALESCE(f.field_count, 0)::int AS field_count,
      COALESCE(f.active_field_count, 0)::int AS active_field_count,
      COALESCE(r.registration_count, 0)::int AS registration_count,
      COALESCE(s.session_count, 0)::int AS session_count,
      COALESCE(st.staff_count, 0)::int AS staff_count
    FROM evt_events e
    LEFT JOIN (
      SELECT
        event_id,
        COUNT(*) AS field_count,
        COUNT(*) FILTER (WHERE status = 'ACTIVE' AND visibility = 'VISIBLE') AS active_field_count
      FROM evt_registration_fields
      GROUP BY event_id
    ) f ON f.event_id = e.event_id
    LEFT JOIN (
      SELECT event_id, COUNT(*) AS registration_count
      FROM evt_registrations
      GROUP BY event_id
    ) r ON r.event_id = e.event_id
    LEFT JOIN (
      SELECT event_id, COUNT(*) AS session_count
      FROM evt_event_sessions
      GROUP BY event_id
    ) s ON s.event_id = e.event_id
    LEFT JOIN (
      SELECT event_id, COUNT(*) FILTER (WHERE status = 'ACTIVE') AS staff_count
      FROM evt_event_staff
      GROUP BY event_id
    ) st ON st.event_id = e.event_id
    ORDER BY e.event_id DESC
  `)
  return rows
}

export async function findEventById(eventId) {
  const { rows } = await pool.query(
    `
    SELECT
      e.event_id,
      e.name,
      e.description,
      e.event_type,
      e.venue,
      e.start_at,
      e.end_at,
      e.registration_open_at,
      e.registration_close_at,
      e.status,
      e.organizer_reference,
      e.configuration,
      e.created_at,
      e.updated_at,
      COALESCE((SELECT COUNT(*) FROM evt_registration_fields f WHERE f.event_id = e.event_id), 0)::int AS field_count,
      COALESCE((SELECT COUNT(*) FROM evt_registrations r WHERE r.event_id = e.event_id), 0)::int AS registration_count,
      COALESCE((SELECT COUNT(*) FROM evt_event_sessions s WHERE s.event_id = e.event_id), 0)::int AS session_count,
      COALESCE((SELECT COUNT(*) FROM evt_event_staff st WHERE st.event_id = e.event_id AND st.status = 'ACTIVE'), 0)::int AS staff_count
    FROM evt_events e
    WHERE e.event_id = $1
    `,
    [eventId],
  )
  return rows[0] || null
}

export async function createEvent(data) {
  const { rows } = await pool.query(
    `
    INSERT INTO evt_events (
      name,
      description,
      event_type,
      venue,
      start_at,
      end_at,
      registration_open_at,
      registration_close_at,
      status,
      organizer_reference,
      configuration
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)
    RETURNING event_id
    `,
    [
      data.name,
      data.description,
      data.event_type,
      data.venue,
      data.start_at,
      data.end_at,
      data.registration_open_at,
      data.registration_close_at,
      data.status,
      data.organizer_reference,
      data.configuration ? JSON.stringify(data.configuration) : null,
    ],
  )
  return findEventById(rows[0].event_id)
}

export async function updateEvent(eventId, data) {
  const { rows } = await pool.query(
    `
    UPDATE evt_events
    SET
      name = $2,
      description = $3,
      event_type = $4,
      venue = $5,
      start_at = $6,
      end_at = $7,
      registration_open_at = $8,
      registration_close_at = $9,
      status = $10,
      organizer_reference = $11,
      configuration = $12::jsonb
    WHERE event_id = $1
    RETURNING event_id
    `,
    [
      eventId,
      data.name,
      data.description,
      data.event_type,
      data.venue,
      data.start_at,
      data.end_at,
      data.registration_open_at,
      data.registration_close_at,
      data.status,
      data.organizer_reference,
      data.configuration ? JSON.stringify(data.configuration) : null,
    ],
  )
  if (!rows[0]) return null
  return findEventById(rows[0].event_id)
}
