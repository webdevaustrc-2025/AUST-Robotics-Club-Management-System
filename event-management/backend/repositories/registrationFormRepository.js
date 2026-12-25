import crypto from 'node:crypto'
import pool from '../../../shared-features/backend/database/db.js'

export async function findFieldsByEventId(eventId, { publicOnly = false } = {}) {
  const fieldConditions = ['f.event_id = $1']
  if (publicOnly) {
    fieldConditions.push("f.status = 'ACTIVE'")
    fieldConditions.push("f.visibility = 'VISIBLE'")
  }

  const { rows: fields } = await pool.query(
    `
    SELECT
      f.field_id,
      f.event_id,
      f.field_key,
      f.label,
      f.field_type,
      f.required,
      f.validation_rule,
      f.sort_order,
      f.visibility,
      f.status,
      f.created_at,
      f.updated_at,
      COALESCE(a.answer_count, 0)::int AS answer_count
    FROM evt_registration_fields f
    LEFT JOIN (
      SELECT field_id, COUNT(*) AS answer_count
      FROM evt_registration_answers
      GROUP BY field_id
    ) a ON a.field_id = f.field_id
    WHERE ${fieldConditions.join(' AND ')}
    ORDER BY f.sort_order ASC, f.field_id ASC
    `,
    [eventId],
  )

  if (fields.length === 0) {
    return []
  }

  const fieldIds = fields.map((f) => f.field_id)
  const optionConditions = ['o.field_id = ANY($1::bigint[])']
  if (publicOnly) {
    optionConditions.push('o.active = TRUE')
  }

  const { rows: options } = await pool.query(
    `
    SELECT
      o.option_id,
      o.field_id,
      o.option_value,
      o.option_label,
      o.sort_order,
      o.active,
      o.created_at,
      o.updated_at
    FROM evt_registration_field_options o
    WHERE ${optionConditions.join(' AND ')}
    ORDER BY o.sort_order ASC, o.option_id ASC
    `,
    [fieldIds],
  )

  const optionsByField = new Map()
  for (const opt of options) {
    const list = optionsByField.get(String(opt.field_id)) || []
    list.push(opt)
    optionsByField.set(String(opt.field_id), list)
  }

  return fields.map((field) => ({
    ...field,
    options: optionsByField.get(String(field.field_id)) || [],
  }))
}

export async function findFieldById(eventId, fieldId) {
  const { rows } = await pool.query(
    `
    SELECT
      f.field_id,
      f.event_id,
      f.field_key,
      f.label,
      f.field_type,
      f.required,
      f.validation_rule,
      f.sort_order,
      f.visibility,
      f.status,
      f.created_at,
      f.updated_at,
      COALESCE((SELECT COUNT(*) FROM evt_registration_answers a WHERE a.field_id = f.field_id), 0)::int AS answer_count
    FROM evt_registration_fields f
    WHERE f.event_id = $1 AND f.field_id = $2
    `,
    [eventId, fieldId],
  )
  const field = rows[0] || null
  if (!field) return null

  const { rows: options } = await pool.query(
    `
    SELECT option_id, field_id, option_value, option_label, sort_order, active, created_at, updated_at
    FROM evt_registration_field_options
    WHERE field_id = $1
    ORDER BY sort_order ASC, option_id ASC
    `,
    [fieldId],
  )

  return { ...field, options }
}

export async function createFieldWithOptions(eventId, fieldData, options = []) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    let sortOrder = fieldData.sort_order
    if (sortOrder === undefined || sortOrder === null) {
      const { rows: maxRows } = await client.query(
        'SELECT COALESCE(MAX(sort_order), -1)::int AS max_sort FROM evt_registration_fields WHERE event_id = $1',
        [eventId],
      )
      sortOrder = maxRows[0].max_sort + 1
    }

    const { rows: createdRows } = await client.query(
      `
      INSERT INTO evt_registration_fields (
        event_id, field_key, label, field_type, required, validation_rule, sort_order, visibility, status
      )
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9)
      RETURNING *
      `,
      [
        eventId,
        fieldData.field_key,
        fieldData.label,
        fieldData.field_type,
        Boolean(fieldData.required),
        fieldData.validation_rule ? JSON.stringify(fieldData.validation_rule) : null,
        sortOrder,
        fieldData.visibility || 'VISIBLE',
        fieldData.status || 'ACTIVE',
      ],
    )
    const field = createdRows[0]

    const insertedOptions = []
    for (let i = 0; i < options.length; i += 1) {
      const opt = options[i]
      const { rows: optRows } = await client.query(
        `
        INSERT INTO evt_registration_field_options (
          field_id, option_value, option_label, sort_order, active
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
        `,
        [
          field.field_id,
          opt.option_value,
          opt.option_label,
          opt.sort_order ?? i,
          opt.active !== undefined ? Boolean(opt.active) : true,
        ],
      )
      insertedOptions.push(optRows[0])
    }

    await client.query('COMMIT')
    return { ...field, answer_count: 0, options: insertedOptions }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function updateField(eventId, fieldId, updates) {
  const { rows } = await pool.query(
    `
    UPDATE evt_registration_fields
    SET
      field_key = $3,
      label = $4,
      field_type = $5,
      required = $6,
      validation_rule = $7::jsonb,
      sort_order = $8,
      visibility = $9,
      status = $10
    WHERE event_id = $1 AND field_id = $2
    RETURNING *
    `,
    [
      eventId,
      fieldId,
      updates.field_key,
      updates.label,
      updates.field_type,
      Boolean(updates.required),
      updates.validation_rule ? JSON.stringify(updates.validation_rule) : null,
      updates.sort_order,
      updates.visibility,
      updates.status,
    ],
  )
  return rows[0] || null
}

export async function updateFieldStatus(eventId, fieldId, status) {
  const { rows } = await pool.query(
    `
    UPDATE evt_registration_fields
    SET status = $3
    WHERE event_id = $1 AND field_id = $2
    RETURNING *
    `,
    [eventId, fieldId, status],
  )
  return rows[0] || null
}

export async function deleteFieldAndOptions(eventId, fieldId) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('DELETE FROM evt_registration_field_options WHERE field_id = $1', [fieldId])
    const { rowCount } = await client.query(
      'DELETE FROM evt_registration_fields WHERE event_id = $1 AND field_id = $2',
      [eventId, fieldId],
    )
    await client.query('COMMIT')
    return rowCount > 0
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function reorderFields(eventId, orderedItems) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    for (const item of orderedItems) {
      await client.query(
        'UPDATE evt_registration_fields SET sort_order = $3 WHERE event_id = $1 AND field_id = $2',
        [eventId, item.field_id, item.sort_order],
      )
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function findOptionById(fieldId, optionId) {
  const { rows } = await pool.query(
    'SELECT * FROM evt_registration_field_options WHERE field_id = $1 AND option_id = $2',
    [fieldId, optionId],
  )
  return rows[0] || null
}

export async function countAnswersUsingOptionValue(fieldId, optionValue) {
  const { rows } = await pool.query(
    `
    SELECT COUNT(*)::int AS count
    FROM evt_registration_answers
    WHERE field_id = $1
      AND (
        value_text = $2
        OR (
          value_json IS NOT NULL
          AND jsonb_typeof(value_json) = 'array'
          AND EXISTS (
            SELECT 1
            FROM jsonb_array_elements(value_json) AS elem
            WHERE (jsonb_typeof(elem) = 'string' AND elem #>> '{}' = $2)
               OR (jsonb_typeof(elem) = 'object' AND elem->>'option_value' = $2)
          )
        )
      )
    `,
    [fieldId, optionValue],
  )
  return rows[0]?.count || 0
}

export async function createOption(fieldId, optionData) {
  let sortOrder = optionData.sort_order
  if (sortOrder === undefined || sortOrder === null) {
    const { rows: maxRows } = await pool.query(
      'SELECT COALESCE(MAX(sort_order), -1)::int AS max_sort FROM evt_registration_field_options WHERE field_id = $1',
      [fieldId],
    )
    sortOrder = maxRows[0].max_sort + 1
  }

  const { rows } = await pool.query(
    `
    INSERT INTO evt_registration_field_options (field_id, option_value, option_label, sort_order, active)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING *
    `,
    [
      fieldId,
      optionData.option_value,
      optionData.option_label,
      sortOrder,
      optionData.active !== undefined ? Boolean(optionData.active) : true,
    ],
  )
  return rows[0]
}

export async function updateOption(fieldId, optionId, updates) {
  const { rows } = await pool.query(
    `
    UPDATE evt_registration_field_options
    SET
      option_value = $3,
      option_label = $4,
      sort_order = $5,
      active = $6
    WHERE field_id = $1 AND option_id = $2
    RETURNING *
    `,
    [fieldId, optionId, updates.option_value, updates.option_label, updates.sort_order, Boolean(updates.active)],
  )
  return rows[0] || null
}

export async function updateOptionStatus(fieldId, optionId, active) {
  const { rows } = await pool.query(
    `
    UPDATE evt_registration_field_options
    SET active = $3
    WHERE field_id = $1 AND option_id = $2
    RETURNING *
    `,
    [fieldId, optionId, Boolean(active)],
  )
  return rows[0] || null
}

export async function reorderOptions(fieldId, orderedItems) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    for (const item of orderedItems) {
      await client.query(
        'UPDATE evt_registration_field_options SET sort_order = $3 WHERE field_id = $1 AND option_id = $2',
        [fieldId, item.option_id, item.sort_order],
      )
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function deleteOption(fieldId, optionId) {
  const { rowCount } = await pool.query(
    'DELETE FROM evt_registration_field_options WHERE field_id = $1 AND option_id = $2',
    [fieldId, optionId],
  )
  return rowCount > 0
}

export async function createRegistrationWithAnswers({ eventId, participant, answers }) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const normalizedEmail = participant.email.trim().toLowerCase()

    // Reuse existing participant for same email snapshot if present; otherwise create a new evt_participants row.
    const { rows: existingParticipants } = await client.query(
      'SELECT * FROM evt_participants WHERE LOWER(email_snapshot) = $1 ORDER BY participant_id ASC LIMIT 1',
      [normalizedEmail],
    )

    let participantRow = existingParticipants[0]
    if (!participantRow) {
      const participantIdentifier = `P-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
      const { rows: createdParticipants } = await client.query(
        `
        INSERT INTO evt_participants (
          user_id, participant_identifier, display_name_snapshot, email_snapshot, phone_snapshot
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
        `,
        [
          participant.user_id || null,
          participantIdentifier,
          participant.full_name.trim(),
          normalizedEmail,
          participant.phone ? participant.phone.trim() : null,
        ],
      )
      participantRow = createdParticipants[0]
    }

    const registrationNumber = `REG-${eventId}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`

    const { rows: regRows } = await client.query(
      `
      INSERT INTO evt_registrations (
        participant_id, event_id, registration_number, status
      )
      VALUES ($1, $2, $3, 'PENDING')
      RETURNING *
      `,
      [participantRow.participant_id, eventId, registrationNumber],
    )
    const registration = regRows[0]

    const storedAnswers = []
    for (const answer of answers) {
      const { rows: answerRows } = await client.query(
        `
        INSERT INTO evt_registration_answers (
          registration_id,
          field_id,
          value_text,
          value_number,
          value_date,
          value_json,
          file_id,
          field_key_snapshot,
          field_label_snapshot,
          field_type_snapshot
        )
        VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10)
        RETURNING *
        `,
        [
          registration.registration_id,
          answer.field_id,
          answer.value_text,
          answer.value_number,
          answer.value_date,
          answer.value_json !== null && answer.value_json !== undefined
            ? JSON.stringify(answer.value_json)
            : null,
          answer.file_id || null,
          answer.field_key_snapshot,
          answer.field_label_snapshot,
          answer.field_type_snapshot,
        ],
      )
      storedAnswers.push(answerRows[0])
    }

    await client.query('COMMIT')
    return {
      registration,
      participant: participantRow,
      answers: storedAnswers,
    }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function findRegistrationsWithAnswersByEventId(eventId) {
  const { rows: registrations } = await pool.query(
    `
    SELECT
      r.registration_id,
      r.event_id,
      r.registration_number,
      r.status,
      r.registered_at,
      p.participant_id,
      p.participant_identifier,
      p.display_name_snapshot,
      p.email_snapshot,
      p.phone_snapshot
    FROM evt_registrations r
    JOIN evt_participants p ON p.participant_id = r.participant_id
    WHERE r.event_id = $1
    ORDER BY r.registered_at DESC, r.registration_id DESC
    `,
    [eventId],
  )

  if (registrations.length === 0) return []

  const regIds = registrations.map((r) => r.registration_id)
  const { rows: answers } = await pool.query(
    `
    SELECT
      a.answer_id,
      a.registration_id,
      a.field_id,
      a.value_text,
      a.value_number,
      a.value_date,
      a.value_json,
      a.file_id,
      a.field_key_snapshot,
      a.field_label_snapshot,
      a.field_type_snapshot,
      a.created_at,
      a.updated_at,
      f.label AS current_label,
      f.field_type AS current_field_type,
      f.status AS current_field_status
    FROM evt_registration_answers a
    JOIN evt_registration_fields f ON f.field_id = a.field_id
    WHERE a.registration_id = ANY($1::bigint[])
    ORDER BY f.sort_order ASC, a.answer_id ASC
    `,
    [regIds],
  )

  const answersByReg = new Map()
  for (const ans of answers) {
    const list = answersByReg.get(String(ans.registration_id)) || []
    list.push(ans)
    answersByReg.set(String(ans.registration_id), list)
  }

  return registrations.map((reg) => ({
    ...reg,
    answers: answersByReg.get(String(reg.registration_id)) || [],
  }))
}
