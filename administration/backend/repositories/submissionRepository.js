import prisma from '../../../shared-features/backend/database/prisma.js'

const db = (client) => client ?? prisma
async function q(client, sql, params = []) {
  const c = db(client)
  // Support both Prisma client/tx ($queryRawUnsafe) and legacy pg pool/client (query)
  const rows = typeof c.$queryRawUnsafe === 'function'
    ? await c.$queryRawUnsafe(sql, ...params)
    : (await c.query(sql, params)).rows
  return { rows }
}

/**
 * Data access for public form filling (`adm_form_submissions`,
 * `adm_form_answers`, `adm_form_answer_options`).
 *
 * Every query is parameterized and scoped to the Administration module. The
 * public fill path only ever reads `ACTIVE` + `VISIBLE` fields, so the builder
 * definition endpoint and the public definition endpoint can stay separate.
 */

/** Returns a form and only its fillable (active, visible) fields with options. */
export async function findFillableForm(formKey, client) {
  const { rows } = await q(client,
    `SELECT
       f.form_id,
       f.form_key,
       f.form_name,
       f.form_description,
       f.form_type,
       f.opening_time,
       f.closing_time,
       f.status,
       f.settings,
       COALESCE(
         (
           SELECT jsonb_agg(
             jsonb_build_object(
               'field_id', fld.field_id,
               'field_key', fld.field_key,
               'label', fld.label,
               'field_type', fld.field_type,
               'validation_rule', fld.validation_rule,
               'sort_order', fld.sort_order,
               'required_flag', fld.required_flag,
               'options', COALESCE(
                 (
                   SELECT jsonb_agg(
                     jsonb_build_object(
                       'field_option_id', opt.field_option_id,
                       'option_value', opt.option_value,
                       'option_label', opt.option_label,
                       'sort_order', opt.sort_order
                     ) ORDER BY opt.sort_order ASC, opt.field_option_id ASC
                   )
                   FROM adm_form_field_options opt
                   WHERE opt.field_id = fld.field_id AND opt.active = TRUE
                 ),
                 '[]'::jsonb
               )
             ) ORDER BY fld.sort_order ASC, fld.field_id ASC
           )
           FROM adm_form_fields fld
           WHERE fld.form_id = f.form_id
             AND fld.status = 'ACTIVE'
             AND fld.visibility = 'VISIBLE'
         ),
         '[]'::jsonb
       ) AS fields
     FROM adm_forms f
     WHERE f.form_key = $1`,
    [formKey],
  )

  const row = rows[0]
  if (!row) return null
  return { form: row, fields: row.fields || [] }
}

/** Inserts one public submission and returns the stored row. */
export async function insertSubmission(
  { formId, applicantName, applicantEmail, submissionNumber },
  client,
) {
  const { rows } = await q(client,
    `INSERT INTO adm_form_submissions (
       form_id,
       submission_number,
       applicant_name_snapshot,
       applicant_email_snapshot,
       status,
       submitted_at
     )
     VALUES ($1, $2, $3, $4, 'SUBMITTED', CURRENT_TIMESTAMP)
     RETURNING *`,
    [formId, submissionNumber, applicantName ?? null, applicantEmail ?? null],
  )
  return rows[0]
}

/**
 * True when a prior submission already carries the same snapshot email. Used
 * only when the form settings forbid duplicate submissions.
 */
export async function submissionExistsForEmail(formId, email, client) {
  const { rows } = await q(client,
    `SELECT 1
       FROM adm_form_submissions
      WHERE form_id = $1 AND applicant_email_snapshot = $2
      LIMIT 1`,
    [formId, email],
  )
  return rows.length > 0
}

/**
 * Inserts every answer of one submission in a single statement.
 * Snapshot columns keep the response readable even if the form changes later.
 */
export async function insertAnswers(submissionId, answers, client) {
  if (answers.length === 0) return []

  const { rows } = await q(client,
    `INSERT INTO adm_form_answers (
       submission_id, field_id, value_text, value_number, value_date, value_json,
       file_id, field_key_snapshot, field_label_snapshot, field_type_snapshot
     )
     SELECT $1, d.field_id, d.value_text, d.value_number::numeric, d.value_date::date, d.value_json::jsonb,
            d.file_id, d.field_key_snapshot, d.field_label_snapshot, d.field_type_snapshot
       FROM unnest(
             $2::bigint[], $3::text[], $4::text[], $5::text[], $6::text[],
             $7::bigint[], $8::text[], $9::text[], $10::text[]
           ) AS d(
             field_id, value_text, value_number, value_date, value_json,
             file_id, field_key_snapshot, field_label_snapshot, field_type_snapshot
           )
     RETURNING *`,
    [
      submissionId,
      answers.map((a) => a.field_id),
      answers.map((a) => (a.value_text ?? null)),
      answers.map((a) => (Number.isFinite(a.value_number) ? String(a.value_number) : null)),
      answers.map((a) => (a.value_date ?? null)),
      answers.map((a) => JSON.stringify(a.value_json ?? null)),
      answers.map((a) => (a.file_id ?? null)),
      answers.map((a) => a.field_key_snapshot),
      answers.map((a) => a.field_label_snapshot),
      answers.map((a) => a.field_type_snapshot),
    ],
  )
  return rows
}

/** Links selected options to answers for select / multi-select fields. */
export async function insertAnswerOptions(entries, client) {
  if (entries.length === 0) return []

  const { rows } = await q(client,
    `INSERT INTO adm_form_answer_options (answer_id, field_option_id)
     SELECT d.answer_id, d.field_option_id
       FROM unnest($1::bigint[], $2::bigint[]) AS d(answer_id, field_option_id)
     RETURNING *`,
    [entries.map((e) => e.answer_id), entries.map((e) => e.field_option_id)],
  )
  return rows
}

/**
 * Records a submission status transition.
 * Used to keep adm_application_status_history complete (including the initial
 * SUBMITTED state recorded at public form submission).
 */
export async function insertStatusHistory(
  { submissionId, fromStatus = null, toStatus, changedByUserId = null, reason = null },
  client,
) {
  const { rows } = await q(
    client,
    `INSERT INTO adm_application_status_history (
       submission_id, from_status, to_status, changed_by_user_id, reason
     )
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [submissionId, fromStatus, toStatus, changedByUserId, reason],
  )
  return rows[0]
}

/**
 * Returns a form and its submissions with their answers for the responses hub.
 *
 * Reads happen in two statements: the form lookup, then every submission for
 * that form with each submission's answers aggregated (including the linked
 * option labels from `adm_form_answer_options`) so the responses page can be
 * rendered without additional round-trips.
 */
export async function findFormResponses(formKey) {
  const formResult = await q(undefined,
    `SELECT
       form_id,
       form_key,
       form_name,
       form_description,
       form_type,
       opening_time,
       closing_time,
       status,
       created_at,
       updated_at
     FROM adm_forms
     WHERE form_key = $1`,
    [formKey],
  )

  const form = formResult.rows[0]
  if (!form) return null

  const { rows } = await q(undefined,
    `SELECT
       sub.submission_id,
       sub.submission_number,
       sub.applicant_name_snapshot,
       sub.applicant_email_snapshot,
       sub.status,
       sub.submitted_at,
       sub.withdrawn_at,
       sub.reviewed_at,
       sub.created_at,
       COALESCE(
         (
           SELECT jsonb_agg(
             jsonb_build_object(
               'answer_id', ans.answer_id,
               'field_id', ans.field_id,
               'field_key', ans.field_key_snapshot,
               'label', ans.field_label_snapshot,
               'field_type', ans.field_type_snapshot,
               'value_text', ans.value_text,
               'value_number', ans.value_number,
               'value_date', ans.value_date,
                'value_json', ans.value_json,
                'file_id', ans.file_id,
                'file_name', (
                  SELECT fl.original_name
                    FROM infra_files fl
                   WHERE fl.file_id = ans.file_id
                ),
                'file_url', (
                  SELECT fl.public_url
                    FROM infra_files fl
                   WHERE fl.file_id = ans.file_id
                ),
                'options', COALESCE(
                 (
                   SELECT jsonb_agg(
                            opt.option_label
                            ORDER BY opt.sort_order ASC, opt.field_option_id ASC
                          )
                     FROM adm_form_answer_options ao
                     JOIN adm_form_field_options opt
                       ON opt.field_option_id = ao.field_option_id
                    WHERE ao.answer_id = ans.answer_id
                 ),
                 '[]'::jsonb
               )
             ) ORDER BY ans.answer_id ASC
           )
           FROM adm_form_answers ans
          WHERE ans.submission_id = sub.submission_id
         ),
         '[]'::jsonb
       ) AS answers
     FROM adm_form_submissions sub
     WHERE sub.form_id = $1
     ORDER BY sub.submitted_at DESC NULLS LAST, sub.submission_id DESC`,
    [form.form_id],
  )

  return { form, submissions: rows }
}

/** Convenience wrapper used by read-only paths. */
export { q as query }