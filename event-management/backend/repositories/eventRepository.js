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
      COALESCE(r.registration_count, 0)::int AS registration_count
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
      COALESCE((SELECT COUNT(*) FROM evt_registrations r WHERE r.event_id = e.event_id), 0)::int AS registration_count
    FROM evt_events e
    WHERE e.event_id = $1
    `,
    [eventId],
  )
  return rows[0] || null
}
