import crypto from 'node:crypto'
import pool from '../../../shared-features/backend/database/db.js'

export async function findEligibilityOverviewByEventId(eventId) {
  const { rows } = await pool.query(
    `
    SELECT
      r.registration_id,
      r.event_id,
      r.registration_number,
      r.status AS registration_status,
      p.participant_id,
      p.display_name_snapshot AS participant_name,
      p.email_snapshot AS participant_email,
      COALESCE((
        SELECT COUNT(*)::int
        FROM evt_attendance a
        JOIN evt_event_sessions s ON s.session_id = a.session_id
        WHERE a.registration_id = r.registration_id
          AND s.event_id = r.event_id
          AND a.status IN ('PRESENT', 'LATE', 'CHECKED_OUT')
      ), 0) AS attended_sessions_count,
      COALESCE((
        SELECT COUNT(*)::int
        FROM evt_event_sessions s
        WHERE s.event_id = r.event_id
          AND s.status <> 'CANCELLED'
      ), 0) AS total_sessions_count
    FROM evt_registrations r
    JOIN evt_participants p ON p.participant_id = r.participant_id
    WHERE r.event_id = $1
    ORDER BY p.display_name_snapshot ASC, r.registration_id ASC
    `,
    [eventId],
  )

  const { rows: segments } = await pool.query(
    `
    SELECT
      rs.registration_segment_id,
      rs.registration_id,
      rs.segment_id,
      seg.name AS segment_name,
      seg.segment_code,
      rs.participation_status,
      rs.eligible_for_result,
      res.position_rank,
      res.textual_result,
      res.result_status
    FROM evt_registration_segments rs
    JOIN evt_registrations r ON r.registration_id = rs.registration_id
    JOIN evt_event_segments seg ON seg.segment_id = rs.segment_id
    LEFT JOIN evt_results res ON res.registration_segment_id = rs.registration_segment_id
    WHERE r.event_id = $1
    ORDER BY seg.name ASC, rs.registration_segment_id ASC
    `,
    [eventId],
  )

  const { rows: eligibilities } = await pool.query(
    `
    SELECT
      el.eligibility_id,
      el.registration_id,
      el.registration_segment_id,
      el.eligibility_type,
      el.eligible,
      el.reason,
      el.evaluated_at,
      el.evaluated_by_user_id,
      ev_u.email AS evaluated_by_email,
      ev_p.full_name AS evaluated_by_name,
      seg.name AS segment_name,
      c.certificate_id,
      c.certificate_number,
      c.status AS certificate_status
    FROM evt_certificate_eligibility el
    JOIN evt_registrations r ON r.registration_id = el.registration_id
    LEFT JOIN evt_registration_segments rs ON rs.registration_segment_id = el.registration_segment_id
    LEFT JOIN evt_event_segments seg ON seg.segment_id = rs.segment_id
    LEFT JOIN core_users ev_u ON ev_u.user_id = el.evaluated_by_user_id
    LEFT JOIN core_user_profiles ev_p ON ev_p.user_id = el.evaluated_by_user_id
    LEFT JOIN evt_certificates c ON c.eligibility_id = el.eligibility_id
    WHERE r.event_id = $1
    ORDER BY el.evaluated_at DESC, el.eligibility_id DESC
    `,
    [eventId],
  )

  const segmentsByReg = new Map()
  for (const seg of segments) {
    const list = segmentsByReg.get(String(seg.registration_id)) || []
    list.push(seg)
    segmentsByReg.set(String(seg.registration_id), list)
  }

  const eligibilitiesByReg = new Map()
  for (const el of eligibilities) {
    const list = eligibilitiesByReg.get(String(el.registration_id)) || []
    list.push(el)
    eligibilitiesByReg.set(String(el.registration_id), list)
  }

  return rows.map((reg) => ({
    ...reg,
    segments: segmentsByReg.get(String(reg.registration_id)) || [],
    eligibilities: eligibilitiesByReg.get(String(reg.registration_id)) || [],
  }))
}

export async function findRegistrationForEligibility(eventId, registrationId, registrationSegmentId = null) {
  const { rows } = await pool.query(
    `
    SELECT
      r.registration_id,
      r.event_id,
      r.registration_number,
      r.status AS registration_status,
      p.display_name_snapshot AS participant_name,
      e.name AS event_name
    FROM evt_registrations r
    JOIN evt_participants p ON p.participant_id = r.participant_id
    JOIN evt_events e ON e.event_id = r.event_id
    WHERE r.event_id = $1 AND r.registration_id = $2
    `,
    [eventId, registrationId],
  )
  const reg = rows[0] || null
  if (!reg) return null

  let segment = null
  if (registrationSegmentId !== null) {
    const { rows: segRows } = await pool.query(
      `
      SELECT
        rs.registration_segment_id,
        rs.segment_id,
        seg.name AS segment_name,
        res.position_rank,
        res.textual_result
      FROM evt_registration_segments rs
      JOIN evt_event_segments seg ON seg.segment_id = rs.segment_id
      LEFT JOIN evt_results res ON res.registration_segment_id = rs.registration_segment_id
      WHERE rs.registration_id = $1 AND rs.registration_segment_id = $2
      `,
      [registrationId, registrationSegmentId],
    )
    segment = segRows[0] || null
  }

  return { ...reg, segment }
}

/**
 * Safely upserts into evt_certificate_eligibility while handling PostgreSQL's
 * default distinct-NULL UNIQUE semantics when registration_segment_id IS NULL.
 */
export async function upsertEligibility({
  registrationId,
  registrationSegmentId,
  eligibilityType,
  eligible,
  reason,
  evaluatedByUserId,
}) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const existingQuery =
      registrationSegmentId === null
        ? {
            text: `
              SELECT eligibility_id
              FROM evt_certificate_eligibility
              WHERE registration_id = $1
                AND registration_segment_id IS NULL
                AND eligibility_type = $2
              LIMIT 1
            `,
            values: [registrationId, eligibilityType],
          }
        : {
            text: `
              SELECT eligibility_id
              FROM evt_certificate_eligibility
              WHERE registration_id = $1
                AND registration_segment_id = $2
                AND eligibility_type = $3
              LIMIT 1
            `,
            values: [registrationId, registrationSegmentId, eligibilityType],
          }

    const { rows: existing } = await client.query(existingQuery)

    let eligibilityRow
    if (existing[0]) {
      const { rows } = await client.query(
        `
        UPDATE evt_certificate_eligibility
        SET
          eligible = $2,
          reason = $3,
          evaluated_at = CURRENT_TIMESTAMP,
          evaluated_by_user_id = $4
        WHERE eligibility_id = $1
        RETURNING *
        `,
        [existing[0].eligibility_id, Boolean(eligible), reason, evaluatedByUserId],
      )
      eligibilityRow = rows[0]
    } else {
      const { rows } = await client.query(
        `
        INSERT INTO evt_certificate_eligibility (
          registration_id,
          registration_segment_id,
          eligibility_type,
          eligible,
          reason,
          evaluated_at,
          evaluated_by_user_id
        )
        VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, $6)
        RETURNING *
        `,
        [
          registrationId,
          registrationSegmentId,
          eligibilityType,
          Boolean(eligible),
          reason,
          evaluatedByUserId,
        ],
      )
      eligibilityRow = rows[0]
    }

    await client.query('COMMIT')
    return eligibilityRow
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function findEligibilityWithContextById(eventId, eligibilityId) {
  const { rows } = await pool.query(
    `
    SELECT
      el.eligibility_id,
      el.registration_id,
      el.registration_segment_id,
      el.eligibility_type,
      el.eligible,
      el.reason,
      el.evaluated_at,
      r.event_id,
      r.registration_number,
      p.display_name_snapshot AS recipient_name,
      p.email_snapshot AS recipient_email,
      e.name AS event_name,
      seg.name AS segment_name,
      res.position_rank,
      res.textual_result,
      c.certificate_id
    FROM evt_certificate_eligibility el
    JOIN evt_registrations r ON r.registration_id = el.registration_id
    JOIN evt_participants p ON p.participant_id = r.participant_id
    JOIN evt_events e ON e.event_id = r.event_id
    LEFT JOIN evt_registration_segments rs ON rs.registration_segment_id = el.registration_segment_id
    LEFT JOIN evt_event_segments seg ON seg.segment_id = rs.segment_id
    LEFT JOIN evt_results res ON res.registration_segment_id = rs.registration_segment_id
    LEFT JOIN evt_certificates c ON c.eligibility_id = el.eligibility_id
    WHERE r.event_id = $1 AND el.eligibility_id = $2
    `,
    [eventId, eligibilityId],
  )
  return rows[0] || null
}

export async function findCertificatesByEventId(eventId) {
  const { rows } = await pool.query(
    `
    SELECT
      c.certificate_id,
      c.eligibility_id,
      c.certificate_number,
      c.document_template_id,
      c.generated_document_id,
      c.recipient_name_snapshot,
      c.event_name_snapshot,
      c.segment_name_snapshot,
      c.position_snapshot,
      c.status,
      c.issued_at,
      c.available_at,
      c.delivered_at,
      c.created_at,
      c.updated_at,
      el.eligibility_type,
      el.eligible,
      el.reason AS eligibility_reason,
      r.registration_id,
      r.registration_number,
      p.email_snapshot AS recipient_email,
      p.display_name_snapshot AS current_participant_name,
      e.name AS current_event_name,
      seg.name AS current_segment_name
    FROM evt_certificates c
    JOIN evt_certificate_eligibility el ON el.eligibility_id = c.eligibility_id
    JOIN evt_registrations r ON r.registration_id = el.registration_id
    JOIN evt_participants p ON p.participant_id = r.participant_id
    JOIN evt_events e ON e.event_id = r.event_id
    LEFT JOIN evt_registration_segments rs ON rs.registration_segment_id = el.registration_segment_id
    LEFT JOIN evt_event_segments seg ON seg.segment_id = rs.segment_id
    WHERE r.event_id = $1
    ORDER BY c.created_at DESC, c.certificate_id DESC
    `,
    [eventId],
  )
  return rows
}

export async function findCertificateById(eventId, certificateId) {
  const { rows } = await pool.query(
    `
    SELECT
      c.*,
      el.eligibility_type,
      el.eligible,
      el.reason AS eligibility_reason,
      r.event_id,
      r.registration_id,
      r.registration_number,
      p.email_snapshot AS recipient_email
    FROM evt_certificates c
    JOIN evt_certificate_eligibility el ON el.eligibility_id = c.eligibility_id
    JOIN evt_registrations r ON r.registration_id = el.registration_id
    JOIN evt_participants p ON p.participant_id = r.participant_id
    WHERE r.event_id = $1 AND c.certificate_id = $2
    `,
    [eventId, certificateId],
  )
  return rows[0] || null
}

export async function createCertificateRecord({
  eventId,
  eligibilityId,
  recipientNameSnapshot,
  eventNameSnapshot,
  segmentNameSnapshot,
  positionSnapshot,
  status = 'ISSUED',
}) {
  const certificateNumber = `CERT-${eventId}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`

  const issuedAt = ['ISSUED', 'AVAILABLE', 'DELIVERED'].includes(status) ? new Date().toISOString() : null
  const availableAt = ['AVAILABLE', 'DELIVERED'].includes(status) ? new Date().toISOString() : null
  const deliveredAt = status === 'DELIVERED' ? new Date().toISOString() : null

  const { rows } = await pool.query(
    `
    INSERT INTO evt_certificates (
      eligibility_id,
      certificate_number,
      document_template_id,
      generated_document_id,
      recipient_name_snapshot,
      event_name_snapshot,
      segment_name_snapshot,
      position_snapshot,
      status,
      issued_at,
      available_at,
      delivered_at
    )
    VALUES ($1, $2, NULL, NULL, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING certificate_id
    `,
    [
      eligibilityId,
      certificateNumber,
      recipientNameSnapshot,
      eventNameSnapshot,
      segmentNameSnapshot,
      positionSnapshot,
      status,
      issuedAt,
      availableAt,
      deliveredAt,
    ],
  )

  return findCertificateById(eventId, rows[0].certificate_id)
}

export async function updateCertificateStatus(eventId, certificateId, status) {
  const { rows } = await pool.query(
    `
    UPDATE evt_certificates c
    SET
      status = $3,
      issued_at = CASE
        WHEN $3 IN ('ISSUED', 'AVAILABLE', 'DELIVERED') THEN COALESCE(c.issued_at, CURRENT_TIMESTAMP)
        ELSE c.issued_at
      END,
      available_at = CASE
        WHEN $3 IN ('AVAILABLE', 'DELIVERED') THEN COALESCE(c.available_at, CURRENT_TIMESTAMP)
        ELSE c.available_at
      END,
      delivered_at = CASE
        WHEN $3 = 'DELIVERED' THEN COALESCE(c.delivered_at, CURRENT_TIMESTAMP)
        ELSE c.delivered_at
      END
    FROM evt_certificate_eligibility el
    JOIN evt_registrations r ON r.registration_id = el.registration_id
    WHERE c.eligibility_id = el.eligibility_id
      AND r.event_id = $1
      AND c.certificate_id = $2
    RETURNING c.certificate_id
    `,
    [eventId, certificateId, status],
  )
  if (!rows[0]) return null
  return findCertificateById(eventId, rows[0].certificate_id)
}

export async function findPortalCertificates(eventId, queryValue) {
  const normalized = String(queryValue || '').trim().toLowerCase()
  const { rows } = await pool.query(
    `
    SELECT
      r.registration_id,
      r.registration_number,
      r.status AS registration_status,
      r.registered_at,
      p.display_name_snapshot,
      p.email_snapshot,
      e.event_id,
      e.name AS event_name,
      e.venue,
      e.start_at,
      e.end_at,
      e.status AS event_status
    FROM evt_registrations r
    JOIN evt_participants p ON p.participant_id = r.participant_id
    JOIN evt_events e ON e.event_id = r.event_id
    WHERE r.event_id = $1
      AND (LOWER(r.registration_number) = $2 OR LOWER(p.email_snapshot) = $2)
    ORDER BY r.registration_id DESC
    LIMIT 1
    `,
    [eventId, normalized],
  )

  const registration = rows[0] || null
  if (!registration) return null

  const { rows: certificates } = await pool.query(
    `
    SELECT
      c.certificate_id,
      c.certificate_number,
      c.generated_document_id,
      c.recipient_name_snapshot,
      c.event_name_snapshot,
      c.segment_name_snapshot,
      c.position_snapshot,
      c.status,
      c.issued_at,
      c.available_at,
      c.delivered_at,
      el.eligibility_type,
      el.reason AS eligibility_reason
    FROM evt_certificates c
    JOIN evt_certificate_eligibility el ON el.eligibility_id = c.eligibility_id
    WHERE el.registration_id = $1
    ORDER BY c.created_at DESC, c.certificate_id DESC
    `,
    [registration.registration_id],
  )

  const { rows: eligibilities } = await pool.query(
    `
    SELECT
      el.eligibility_id,
      el.eligibility_type,
      el.eligible,
      el.reason,
      el.evaluated_at,
      seg.name AS segment_name
    FROM evt_certificate_eligibility el
    LEFT JOIN evt_registration_segments rs ON rs.registration_segment_id = el.registration_segment_id
    LEFT JOIN evt_event_segments seg ON seg.segment_id = rs.segment_id
    WHERE el.registration_id = $1
    ORDER BY el.evaluated_at DESC
    `,
    [registration.registration_id],
  )

  return { registration, eligibilities, certificates }
}
