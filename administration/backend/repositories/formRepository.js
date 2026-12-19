import prisma from '../../../shared-features/backend/database/prisma.js'

const db = (client) => client ?? prisma
async function q(client, sql, params = []) {
  const c = db(client)
  const rows = typeof c.$queryRawUnsafe === 'function'
    ? await c.$queryRawUnsafe(sql, ...params)
    : (await c.query(sql, params)).rows
  return { rows }
}

const ts = (v) => {
  if (v == null || v === '') return null
  if (v instanceof Date) return v
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}


const FORM_LIST_COLUMNS = `
  f.form_id,
  f.form_key,
  f.form_name,
  f.form_description,
  f.form_type,
  f.opening_time,
  f.closing_time,
  f.owner_user_id,
  f.status,
  f.settings,
  f.created_at,
  f.updated_at,
  (SELECT COUNT(*)::int FROM adm_form_fields fld WHERE fld.form_id = f.form_id AND fld.status = 'ACTIVE') AS field_count,
  (SELECT COUNT(*)::int FROM adm_form_submissions sub WHERE sub.form_id = f.form_id) AS response_count
`

/**
 * Data access for `adm_forms`, `adm_form_fields` and `adm_form_field_options`.
 * All queries are parameterized and scoped to the Administration module.
 */

/** Lists forms with their field and response counts, newest first. */
export async function listForms(client) {
  const { rows } = await q(client,
    `SELECT ${FORM_LIST_COLUMNS}
       FROM adm_forms f
      ORDER BY f.created_at DESC, f.form_id DESC`,
  )
  return rows
}

/**
 * Closes ACTIVE forms whose closing_time has passed.
 * Keeps stored status consistent with real-world state.
 */
export async function closeExpiredActiveForms(client) {
  const { rows } = await q(client,
    `UPDATE adm_forms
        SET status = 'CLOSED'
      WHERE status = 'ACTIVE'
        AND closing_time IS NOT NULL
        AND closing_time < NOW()
      RETURNING form_id`,
  )
  return rows
}

/** Returns one form row by its stable `form_key`. */
export async function findFormByKey(formKey, client) {
  const { rows } = await q(client,
    `SELECT ${FORM_LIST_COLUMNS}
       FROM adm_forms f
      WHERE f.form_key = $1`,
    [formKey],
  )
  return rows[0] || null
}

/**
 * Loads a form with its fields and options using a single round-trip.
 *
 * The form, its fields and their options are fetched as three parallel
 * sub-selects in one statement. A builder save is latency-bound against the
 * pooled Neon endpoint (~300ms per round-trip), so collapsing reads into one
 * query is the difference between a fast and an unusable editor.
 */
export async function findFormDefinition(formKey, client) {
  const { rows } = await q(client,
    `SELECT
       f.*,
       (SELECT COUNT(*)::int FROM adm_form_fields fld WHERE fld.form_id = f.form_id AND fld.status = 'ACTIVE') AS field_count,
       (SELECT COUNT(*)::int FROM adm_form_submissions sub WHERE sub.form_id = f.form_id) AS response_count,
       COALESCE(
         (
           SELECT jsonb_agg(
             jsonb_build_object(
               'field_id', fld.field_id,
               'form_id', fld.form_id,
               'field_key', fld.field_key,
               'label', fld.label,
               'field_type', fld.field_type,
               'validation_rule', fld.validation_rule,
               'sort_order', fld.sort_order,
               'visibility', fld.visibility,
               'required_flag', fld.required_flag,
               'status', fld.status,
               'options', COALESCE(
                 (
                   SELECT jsonb_agg(
                     jsonb_build_object(
                       'field_option_id', opt.field_option_id,
                       'field_id', opt.field_id,
                       'option_value', opt.option_value,
                       'option_label', opt.option_label,
                       'sort_order', opt.sort_order,
                       'active', opt.active
                     ) ORDER BY opt.sort_order ASC, opt.field_option_id ASC
                   )
                   FROM adm_form_field_options opt
                   WHERE opt.field_id = fld.field_id
                 ),
                 '[]'::jsonb
               )
             ) ORDER BY fld.sort_order ASC, fld.field_id ASC
           )
           FROM adm_form_fields fld
           WHERE fld.form_id = f.form_id
         ),
         '[]'::jsonb
       ) AS definition_fields
     FROM adm_forms f
     WHERE f.form_key = $1`,
    [formKey],
  )

  const row = rows[0]
  if (!row) return null

  const { definition_fields: rawFields, ...form } = row
  const fields = rawFields || []

  const options = new Map()
  for (const field of fields) {
    options.set(String(field.field_id), field.options || [])
  }

  return { form, fields, options }
}

/**
 * Loads everything `saveFormDefinition` needs in a single statement: the form
 * row, its fields, and the submission/answer guards.
 *
 * Collapsing these three reads removes two ~300ms round-trips per save.
 */
export async function findFormForSave(formKey, client) {
  const { rows } = await q(client,
    `SELECT
       f.*,
       (SELECT COUNT(*)::int FROM adm_form_fields fld WHERE fld.form_id = f.form_id AND fld.status = 'ACTIVE') AS field_count,
       (SELECT COUNT(*)::int FROM adm_form_submissions sub WHERE sub.form_id = f.form_id) AS response_count,
       COALESCE(
         (
           SELECT jsonb_agg(to_jsonb(fld) ORDER BY fld.sort_order ASC, fld.field_id ASC)
             FROM adm_form_fields fld
            WHERE fld.form_id = f.form_id
         ),
         '[]'::jsonb
       ) AS saved_fields,
       EXISTS (SELECT 1 FROM adm_form_submissions sub2 WHERE sub2.form_id = f.form_id) AS has_submissions,
       EXISTS (
         SELECT 1
           FROM adm_form_answers ans
           JOIN adm_form_fields fld2 ON fld2.field_id = ans.field_id
          WHERE fld2.form_id = f.form_id
       ) AS has_answers,
       COALESCE(
         (
           SELECT jsonb_object_agg(cnt.field_id::text, cnt.count)
             FROM (
               SELECT ans.field_id, COUNT(*)::int AS count
                 FROM adm_form_answers ans
                 JOIN adm_form_fields fld3 ON fld3.field_id = ans.field_id
                WHERE fld3.form_id = f.form_id
                GROUP BY ans.field_id
             ) cnt
         ),
         '{}'::jsonb
       ) AS answer_counts
     FROM adm_forms f
     WHERE f.form_key = $1`,
    [formKey],
  )

  const row = rows[0]
  if (!row) return null

  const { saved_fields: fields, has_submissions, has_answers, answer_counts, ...form } = row

  return {
    form,
    fields: fields || [],
    guards: {
      hasSubmissions: Boolean(has_submissions),
      hasAnswers: Boolean(has_answers),
      answerCounts: answer_counts || {},
    },
  }
}

/** Counts the active fields of a form. */
export async function countActiveFields(formId, client) {
  const { rows } = await q(client,
    `SELECT COUNT(*)::int AS count
       FROM adm_form_fields
      WHERE form_id = $1 AND status = 'ACTIVE'`,
    [formId],
  )
  return rows[0].count
}

/** Returns all fields for a form in builder order. */
export async function listFields(formId, client) {
  const { rows } = await q(client,
    `SELECT *
       FROM adm_form_fields
      WHERE form_id = $1
      ORDER BY sort_order ASC, field_id ASC`,
    [formId],
  )
  return rows
}

/** Returns all choices for a set of fields, keyed by field id. */
export async function listOptionsForFields(fieldIds, client) {
  if (fieldIds.length === 0) return new Map()

  const { rows } = await q(client,
    `SELECT *
       FROM adm_form_field_options
      WHERE field_id = ANY($1::bigint[])
      ORDER BY sort_order ASC, field_option_id ASC`,
    [fieldIds],
  )

  return groupOptions(rows)
}

function groupOptions(rows) {
  const grouped = new Map()
  for (const row of rows) {
    const list = grouped.get(String(row.field_id)) || []
    list.push(row)
    grouped.set(String(row.field_id), list)
  }
  return grouped
}

/** True when any form already uses this `form_key`. */
export async function formKeyExists(formKey, client) {
  const { rows } = await q(client,'SELECT 1 FROM adm_forms WHERE form_key = $1', [formKey])
  return rows.length > 0
}

/**
 * Reads every guard the save path needs in one statement.
 *
 * `has_submissions` blocks destructive edits, `has_answers` decides whether a
 * removed field is deactivated or deleted, and `answer_counts` gives the
 * per-field answer totals so the save does not need one query per removed
 * field.
 */
export async function getFormGuards(formId, client) {
  const { rows } = await q(client,
    `SELECT
       EXISTS (SELECT 1 FROM adm_form_submissions sub WHERE sub.form_id = $1) AS has_submissions,
       EXISTS (
         SELECT 1
           FROM adm_form_answers ans
           JOIN adm_form_fields fld ON fld.field_id = ans.field_id
          WHERE fld.form_id = $1
       ) AS has_answers,
       COALESCE(
         (
           SELECT jsonb_object_agg(fld.field_id::text, cnt.count)
             FROM (
               SELECT ans.field_id, COUNT(*)::int AS count
                 FROM adm_form_answers ans
                 JOIN adm_form_fields fld ON fld.field_id = ans.field_id
                WHERE fld.form_id = $1
                GROUP BY ans.field_id
             ) cnt
             JOIN adm_form_fields fld ON fld.field_id = cnt.field_id
            WHERE fld.form_id = $1
         ),
         '{}'::jsonb
       ) AS answer_counts`,
    [formId],
  )

  const row = rows[0] || {}
  return {
    hasSubmissions: Boolean(row.has_submissions),
    hasAnswers: Boolean(row.has_answers),
    answerCounts: row.answer_counts || {},
  }
}

/** True when the form already has submissions that must block destructive edits. */
export async function formHasSubmissions(formId, client) {
  const { rows } = await q(client,
    'SELECT 1 FROM adm_form_submissions WHERE form_id = $1 LIMIT 1',
    [formId],
  )
  return rows.length > 0
}

/** Finds a free `form_key` by appending a numeric suffix. */
export async function findAvailableFormKey(baseKey, client) {
  const { rows } = await q(client,
    `SELECT form_key
       FROM adm_forms
      WHERE form_key = $1 OR form_key LIKE $2
      ORDER BY form_key`,
    [baseKey, `${baseKey}-%`],
  )

  const taken = new Set(rows.map((row) => row.form_key))
  if (!taken.has(baseKey)) return baseKey

  let suffix = 2
  while (taken.has(`${baseKey}-${suffix}`)) suffix += 1
  return `${baseKey}-${suffix}`
}

/** Resolves the first available `core_users` row to satisfy the owner FK. */
export async function findDefaultOwner(client) {
  const { rows } = await q(client,
    `SELECT user_id FROM core_users WHERE status = 'ACTIVE' ORDER BY user_id LIMIT 1`,
  )
  return rows[0]?.user_id ?? null
}

/** Inserts a form definition row and returns it. */
export async function insertForm(payload, ownerUserId, client) {
  const { rows } = await q(client,
    `INSERT INTO adm_forms (
       form_key, form_name, form_description, form_type,
       opening_time, closing_time, owner_user_id, status, settings
     )
     VALUES ($1, $2, $3, $4, $5::timestamptz, $6::timestamptz, $7, $8, $9::jsonb)
     RETURNING *`,
    [
      payload.form_key,
      payload.form_name,
      payload.form_description ?? null,
      payload.form_type,
      ts(payload.opening_time),
      ts(payload.closing_time),
      ownerUserId,
      payload.status ?? 'DRAFT',
      JSON.stringify(payload.settings ?? {}),
    ],
  )
  return rows[0]
}

/** Updates the mutable form metadata columns. */
export async function updateForm(formId, payload, client) {
  const { rows } = await q(client,
    `UPDATE adm_forms
        SET form_key = $2,
            form_name = $3,
            form_description = $4,
            form_type = $5,
            opening_time = $6::timestamptz,
            closing_time = $7::timestamptz,
            status = $8,
            settings = $9::jsonb
      WHERE form_id = $1
      RETURNING *`,
    [
      formId,
      payload.form_key,
      payload.form_name,
      payload.form_description ?? null,
      payload.form_type,
      ts(payload.opening_time),
      ts(payload.closing_time),
      payload.status ?? 'DRAFT',
      JSON.stringify(payload.settings ?? {}),
    ],
  )
  return rows[0]
}

/** Merges builder-only display values into the `validation_rule` JSONB column. */
function toValidationRule(field) {
  return JSON.stringify({ ...field.validation_rule, presentation: field.presentation })
}

/**
 * Inserts many dynamic fields in one statement.
 *
 * Returns the created rows keyed by `field_key`, which is unique per form, so
 * the caller can match generated `field_id`s back to its request without
 * relying on row order.
 */
export async function insertFields(formId, fields, client) {
  if (fields.length === 0) return new Map()

  const { rows } = await q(client,
    `INSERT INTO adm_form_fields (
       form_id, field_key, label, field_type, validation_rule,
       sort_order, visibility, required_flag, status
     )
     SELECT $1, d.field_key, d.label, d.field_type, d.validation_rule::jsonb,
            d.sort_order, d.visibility, d.required_flag, d.status
       FROM unnest(
              $2::text[], $3::text[], $4::text[], $5::text[],
              $6::int[],  $7::text[], $8::boolean[], $9::text[]
            ) AS d(
              field_key, label, field_type, validation_rule,
              sort_order, visibility, required_flag, status
            )
     RETURNING *`,
    [
      formId,
      fields.map((f) => f.field_key),
      fields.map((f) => f.label),
      fields.map((f) => f.field_type),
      fields.map(toValidationRule),
      fields.map((f) => f.sort_order ?? 0),
      fields.map((f) => f.visibility ?? 'VISIBLE'),
      fields.map((f) => Boolean(f.required_flag)),
      fields.map((f) => f.status ?? 'ACTIVE'),
    ],
  )

  return new Map(rows.map((row) => [row.field_key, row]))
}

/** Updates many dynamic fields in one statement. Returns the updated rows. */
export async function updateFields(formId, fields, client) {
  if (fields.length === 0) return []

  const { rows } = await q(client,
    `UPDATE adm_form_fields f
        SET field_key = d.field_key,
            label = d.label,
            field_type = d.field_type,
            validation_rule = d.validation_rule::jsonb,
            sort_order = d.sort_order,
            visibility = d.visibility,
            required_flag = d.required_flag,
            status = d.status
       FROM unnest(
              $2::bigint[], $3::text[], $4::text[], $5::text[],
              $6::text[], $7::int[],  $8::text[], $9::boolean[], $10::text[]
            ) AS d(
              field_id, field_key, label, field_type, validation_rule,
              sort_order, visibility, required_flag, status
            )
      WHERE f.form_id = $1 AND f.field_id = d.field_id
     RETURNING f.*`,
    [
      formId,
      fields.map((f) => f.field_id),
      fields.map((f) => f.field_key),
      fields.map((f) => f.label),
      fields.map((f) => f.field_type),
      fields.map(toValidationRule),
      fields.map((f) => f.sort_order ?? 0),
      fields.map((f) => f.visibility ?? 'VISIBLE'),
      fields.map((f) => Boolean(f.required_flag)),
      fields.map((f) => f.status ?? 'ACTIVE'),
    ],
  )

  return rows
}

/**
 * Deactivates fields instead of deleting them, preserving stored answers.
 */
export async function deactivateFields(fieldIds, client) {
  if (fieldIds.length === 0) return
  await q(client,
    `UPDATE adm_form_fields
        SET status = 'INACTIVE'
      WHERE field_id = ANY($1::bigint[])`,
    [fieldIds],
  )
}

/** Hard-deletes fields and their options. Only safe when no answers exist. */
export async function deleteFields(fieldIds, client) {
  if (fieldIds.length === 0) return
  await q(client,'DELETE FROM adm_form_field_options WHERE field_id = ANY($1::bigint[])', [
    fieldIds,
  ])
  await q(client,'DELETE FROM adm_form_fields WHERE field_id = ANY($1::bigint[])', [fieldIds])
}

/** Clears the option list of every supplied field in one statement. */
export async function clearFieldOptions(fieldIds, client) {
  if (fieldIds.length === 0) return
  // Preserve option rows referenced by submitted answers (FK is RESTRICT).
  await q(client,
    `DELETE FROM adm_form_field_options opt
      WHERE opt.field_id = ANY($1::bigint[])
        AND NOT EXISTS (
          SELECT 1 FROM adm_form_answer_options ao
           WHERE ao.field_option_id = opt.field_option_id
        )`,
    [fieldIds],
  )
}

/**
 * Inserts option rows for many fields in one statement.
 *
 * `entries` is `[{ field_id, option_value, option_label, sort_order, active }]`.
 */
export async function insertOptions(entries, client) {
  if (entries.length === 0) return []

  const { rows } = await q(client,
    `INSERT INTO adm_form_field_options (field_id, option_value, option_label, sort_order, active)
     SELECT *
       FROM unnest($1::bigint[], $2::text[], $3::text[], $4::int[], $5::boolean[])
     ON CONFLICT ON CONSTRAINT uk_adm_form_field_options_value
     DO UPDATE SET
       option_label = EXCLUDED.option_label,
       sort_order = EXCLUDED.sort_order,
       active = EXCLUDED.active
     RETURNING *`,
    [
      entries.map((e) => e.field_id),
      entries.map((e) => e.option_value),
      entries.map((e) => e.option_label),
      entries.map((e) => e.sort_order ?? 0),
      entries.map((e) => e.active !== false),
    ],
  )

  return rows
}

/**
 * Replaces the option lists of every supplied field using two statements
 * instead of one DELETE per field plus one INSERT per option.
 *
 * The DELETE and INSERT must stay separate: data-modifying CTEs share a
 * snapshot, so folding them together would make the unique check on
 * `(field_id, option_value)` see rows the DELETE has not yet removed.
 */
export async function replaceFieldOptions(fieldIds, optionsByFieldId, client) {
  if (fieldIds.length === 0) return []

  await clearFieldOptions(fieldIds, client)

  const entries = []
  for (const fieldId of fieldIds) {
    for (const option of optionsByFieldId.get(Number(fieldId)) || []) {
      entries.push({
        field_id: Number(fieldId),
        option_value: option.option_value,
        option_label: option.option_label,
        sort_order: option.sort_order ?? 0,
        active: option.active !== false,
      })
    }
  }

  return insertOptions(entries, client)
}

/**
 * Applies the two removal strategies for fields missing from the builder:
 * deactivate the ones carrying answers, hard-delete the rest.
 *
 * These run as separate statements because `adm_form_field_options.field_id`
 * is `ON DELETE RESTRICT`; the options must be gone before the field rows.
 */
export async function removeFields(deactivateIds, deleteIds, client) {
  if (deactivateIds.length === 0 && deleteIds.length === 0) return

  await deactivateFields(deactivateIds, client)
  await deleteFields(deleteIds, client)
}

/** Deletes a form with its fields and options. */
export async function deleteForm(formId, client) {
  await q(client,
    `DELETE FROM adm_form_field_options
      WHERE field_id IN (SELECT field_id FROM adm_form_fields WHERE form_id = $1)`,
    [formId],
  )
  await q(client,'DELETE FROM adm_form_fields WHERE form_id = $1', [formId])
  await q(client,'DELETE FROM adm_forms WHERE form_id = $1', [formId])
}

/** Applies a new status to many forms at once. */
export async function updateStatuses(formIds, status, client) {
  const { rows } = await q(client,
    `UPDATE adm_forms
        SET status = $2
      WHERE form_id = ANY($1::bigint[])
      RETURNING form_id, status`,
    [formIds, status],
  )
  return rows
}

/**
 * Publishes one form: activates it and stamps its opening time if unset.
 * `closing_time` is left untouched so the configured deadline is preserved.
 */
export async function activateForm(formId, client) {
  const { rows } = await q(client,
    `UPDATE adm_forms
        SET status = 'ACTIVE',
            opening_time = COALESCE(opening_time, CURRENT_TIMESTAMP)
      WHERE form_id = $1
      RETURNING *`,
    [formId],
  )
  return rows[0] || null
}

/** Applies a single status to one form. */
export async function setFormStatus(formId, status, client) {
  const { rows } = await q(client,
    `UPDATE adm_forms
        SET status = $2
      WHERE form_id = $1
      RETURNING *`,
    [formId, status],
  )
  return rows[0] || null
}

/** Copies a form and its full field/option definition into a new draft. */
export async function duplicateForm(form, fields, optionsByField, client) {
  const copy = await insertForm(
    {
      form_key: form.form_key,
      form_name: `${form.form_name} (Copy)`,
      form_description: form.form_description,
      form_type: form.form_type,
      opening_time: null,
      closing_time: null,
      status: 'DRAFT',
      settings: form.settings ?? {},
    },
    form.owner_user_id,
    client,
  )

  if (fields.length === 0) return copy

  const created = await insertFields(
    copy.form_id,
    fields.map((field) => ({
      field_key: field.field_key,
      label: field.label,
      field_type: field.field_type,
      validation_rule: field.validation_rule ?? {},
      sort_order: field.sort_order,
      visibility: field.visibility,
      required_flag: field.required_flag,
      status: field.status,
      presentation: field.validation_rule?.presentation ?? {
        placeholder: null,
        help_text: null,
        step_index: 0,
      },
    })),
    client,
  )

  const newFieldIds = fields.map((field) => Number(created.get(field.field_key)?.field_id))
  const optionsByNewFieldId = new Map()

  newFieldIds.forEach((newId, index) => {
    const sourceOptions = optionsByField.get(String(fields[index].field_id)) || []
    optionsByNewFieldId.set(
      newId,
      sourceOptions.map((option) => ({
        option_value: option.option_value,
        option_label: option.option_label,
        sort_order: option.sort_order,
        active: option.active,
      })),
    )
  })

  await replaceFieldOptions(newFieldIds, optionsByNewFieldId, client)

  return copy
}

/** Convenience wrapper used by read-only paths. */
export { q as query }