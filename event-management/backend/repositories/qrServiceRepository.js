import db from '../../../shared-features/backend/database/db.js';

// ---------- QR CODES (evt_qr_codes) ----------
export async function findQrByRegistrationId(registrationId) {
  const { rows } = await db.query(
    `SELECT * FROM evt_qr_codes WHERE registration_id = $1 ORDER BY qr_code_id DESC LIMIT 1`,
    [registrationId]
  );
  return rows[0] || null;
}

export async function findQrByToken(token) {
  const { rows } = await db.query(
    `SELECT * FROM evt_qr_codes WHERE token = $1 LIMIT 1`,
    [token]
  );
  return rows[0] || null;
}

export async function insertQrCode({ registration_id, token, token_hash, expires_at }) {
  const { rows } = await db.query(
    `INSERT INTO evt_qr_codes (registration_id, token, token_hash, status, expires_at)
     VALUES ($1, $2, $3, 'ACTIVE', $4)
     RETURNING *`,
    [registration_id, token, token_hash, expires_at || null]
  );
  return rows[0];
}

export async function updateQrStatus(qrCodeId, status) {
  const { rows } = await db.query(
    `UPDATE evt_qr_codes
     SET status = $1,
         revoked_at = CASE WHEN $1 = 'REVOKED' THEN CURRENT_TIMESTAMP ELSE revoked_at END,
         updated_at = CURRENT_TIMESTAMP
     WHERE qr_code_id = $2
     RETURNING *`,
    [status, qrCodeId]
  );
  return rows[0] || null;
}

// ---------- SERVICE TYPES (evt_service_types) ----------
export async function findAllServiceTypes() {
  const { rows } = await db.query(
    `SELECT * FROM evt_service_types ORDER BY service_type_id DESC`
  );
  return rows;
}

export async function insertServiceType({ name, description, default_multi_use, status }) {
  const { rows } = await db.query(
    `INSERT INTO evt_service_types (name, description, default_multi_use, status)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [name, description || null, Boolean(default_multi_use), status || 'ACTIVE']
  );
  return rows[0];
}

// ---------- EVENT SERVICES (evt_event_services) ----------
export async function findEventServices(eventId) {
  const params = [];
  let query = `
    SELECT es.*, st.name AS service_type_name
    FROM evt_event_services es
    JOIN evt_service_types st ON st.service_type_id = es.service_type_id
  `;
  if (eventId) {
    params.push(eventId);
    query += ` WHERE es.event_id = $1`;
  }
  query += ` ORDER BY es.event_service_id DESC`;

  const { rows } = await db.query(query, params);
  return rows;
}

export async function findEventServiceById(eventServiceId) {
  const { rows } = await db.query(
    `SELECT * FROM evt_event_services WHERE event_service_id = $1 LIMIT 1`,
    [eventServiceId]
  );
  return rows[0] || null;
}

export async function insertEventService({
  event_id,
  service_type_id,
  name,
  configuration,
  active,
  multi_use,
}) {
  const { rows } = await db.query(
    `INSERT INTO evt_event_services
      (event_id, service_type_id, name, configuration, active, multi_use)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      event_id,
      service_type_id,
      name,
      configuration ? JSON.stringify(configuration) : null,
      active !== undefined ? Boolean(active) : true,
      Boolean(multi_use),
    ]
  );
  return rows[0];
}

// ---------- SERVICE USAGE (evt_service_usage) ----------
export async function findUsageByServiceAndRegistration(eventServiceId, registrationId) {
  const { rows } = await db.query(
    `SELECT * FROM evt_service_usage
     WHERE event_service_id = $1 AND registration_id = $2
     ORDER BY usage_sequence DESC`,
    [eventServiceId, registrationId]
  );
  return rows;
}

export async function insertServiceUsage({
  event_service_id,
  registration_id,
  qr_code_id,
  operator_user_id,
  usage_sequence,
  status,
  result,
  notes,
}) {
  const { rows } = await db.query(
    `INSERT INTO evt_service_usage
      (event_service_id, registration_id, qr_code_id, operator_user_id, usage_sequence, status, result, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      event_service_id,
      registration_id,
      qr_code_id,
      operator_user_id || null,
      usage_sequence,
      status || 'SUCCESS',
      result || 'GRANTED',
      notes || null,
    ]
  );
  return rows[0];
}

export async function findUsageLogs({ eventServiceId, registrationId }) {
  const conditions = [];
  const params = [];

  if (eventServiceId) {
    params.push(eventServiceId);
    conditions.push(`su.event_service_id = $${params.length}`);
  }
  if (registrationId) {
    params.push(registrationId);
    conditions.push(`su.registration_id = $${params.length}`);
  }

  let query = `
    SELECT su.*, es.name AS service_name, es.event_id
    FROM evt_service_usage su
    JOIN evt_event_services es ON es.event_service_id = su.event_service_id
  `;
  if (conditions.length > 0) {
    query += ` WHERE ${conditions.join(' AND ')}`;
  }
  query += ` ORDER BY su.used_at DESC`;

  const { rows } = await db.query(query, params);
  return rows;
}
