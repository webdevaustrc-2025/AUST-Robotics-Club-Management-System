import db from '../../../shared-features/backend/database/db.js';


export const insertNotificationEvent = async ({
  registration_id = null,
  event_id,
  message_id = null,
  notification_type,
  status = 'PENDING',
  reference = null,
}) => {
  const query = `
    INSERT INTO evt_notification_events
      (registration_id, event_id, message_id, notification_type, status, reference)
    VALUES
      ($1, $2, $3, $4, $5, $6)
    RETURNING *;
  `;
  const values = [registration_id, event_id, message_id, notification_type, status, reference];
  const { rows } = await db.query(query, values);
  return rows[0];
};

export const findNotificationEvents = async ({ event_id, registration_id, status, notification_type }) => {
  const conditions = [];
  const values = [];

  if (event_id) {
    values.push(Number(event_id));
    conditions.push(`event_id = $${values.length}`);
  }
  if (registration_id) {
    values.push(Number(registration_id));
    conditions.push(`registration_id = $${values.length}`);
  }
  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }
  if (notification_type) {
    values.push(notification_type);
    conditions.push(`notification_type = $${values.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const query = `
    SELECT *
    FROM evt_notification_events
    ${whereClause}
    ORDER BY triggered_at DESC, notification_event_id DESC
    LIMIT 200;
  `;
  const { rows } = await db.query(query, values);
  return rows;
};

export const findNotificationEventById = async (notificationEventId) => {
  const { rows } = await db.query(
    `SELECT * FROM evt_notification_events WHERE notification_event_id = $1 LIMIT 1;`,
    [Number(notificationEventId)]
  );
  return rows[0] || null;
};

export const updateNotificationStatus = async (notificationEventId, { status, message_id = null }) => {
  const { rows } = await db.query(
    `
      UPDATE evt_notification_events
      SET status = $1,
          message_id = COALESCE($2, message_id),
          updated_at = CURRENT_TIMESTAMP
      WHERE notification_event_id = $3
      RETURNING *;
    `,
    [status, message_id, Number(notificationEventId)]
  );
  return rows[0] || null;
};
