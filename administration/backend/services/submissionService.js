import { randomBytes } from 'node:crypto'
import ApiError from '../../../shared-features/backend/errors/ApiError.js'
import prisma from '../../../shared-features/backend/database/prisma.js'
import * as fileRepo from '../../../shared-features/backend/files/fileRepository.js'
import * as submissionRepo from '../repositories/submissionRepository.js'

/**
 * Public Administration form filling.
 *
 * These endpoints are intentionally unauthenticated: publishing a form hands
 * out a link to the whole world. The backend still enforces that only
 * `ACTIVE` forms inside their opening/closing window can be read or submitted,
 * and that individual answers match the field type and the active option list.
 *
 * File answers are uploaded first through the shared file API
 * (`POST /api/shared/files`), which returns a `file_id`. The submission then
 * carries that id and we verify it references an ACTIVE `infra_files` row
 * before persisting, so a client cannot attach an arbitrary file id.
 */

/** A form is fillable while it is active and inside its open/close window. */
function isFillable(form) {
  const now = Date.now()

  if (form.status !== 'ACTIVE') return false
  if (form.opening_time && new Date(form.opening_time).getTime() > now) return false
  if (form.closing_time && new Date(form.closing_time).getTime() < now) return false

  return true
}

function assertFillable(snapshot) {
  if (!snapshot || !isFillable(snapshot.form)) {
    throw ApiError.notFound('This form is not accepting responses at the moment.')
  }

  if (snapshot.form.settings?.require_auth) {
    throw ApiError.forbidden('This form requires signing in before you can respond.')
  }
}

/** Projects one stored field into the applicant-facing fill shape. */
function toFillableField(field) {
  const presentation = field.validation_rule?.presentation ?? {}
  const validation = { ...field.validation_rule }
  delete validation.presentation

  return {
    field_id: Number(field.field_id),
    field_key: field.field_key,
    label: field.label,
    field_type: field.field_type,
    required_flag: Boolean(field.required_flag),
    sort_order: field.sort_order,
    step_index: presentation.step_index ?? 0,
    placeholder: presentation.placeholder ?? '',
    help_text: presentation.help_text ?? '',
    validation,
    options: (field.options ?? []).map((option) => ({
      value: option.option_value,
      label: option.option_label,
    })),
  }
}

function toFillableDefinition(snapshot) {
  const { form, fields } = snapshot
  return {
    form_id: Number(form.form_id),
    form_key: form.form_key,
    form_name: form.form_name,
    form_description: form.form_description,
    form_type: form.form_type,
    opening_time: form.opening_time,
    closing_time: form.closing_time,
    status: form.status,
    settings: {
      confirmation_message:
        form.settings?.confirmation_message || 'Thank you for your response.',
      steps: form.settings?.steps?.length ? form.settings.steps : ['General Information'],
      allow_multiple_submissions: Boolean(form.settings?.allow_multiple_submissions),
      require_auth: Boolean(form.settings?.require_auth),
    },
    fields: [...fields].sort((a, b) => a.sort_order - b.sort_order).map(toFillableField),
  }
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  return email || null
}

/**
 * Validates one answer against its field definition.
 * Returns `null` for a blank optional answer, or the answer parts to persist.
 */
function validateAnswer(field, value) {
  const type = field.field_type
  const options = field.options ?? []

  switch (type) {
    case 'text':
    case 'textarea': {
      if (typeof value !== 'string' || value.trim() === '') return null
      return { value_text: value }
    }
    case 'number': {
      if (value === '' || value == null) return null
      const number = Number(value)
      if (!Number.isFinite(number)) throw new Error('Enter a valid number')
      return { value_number: number }
    }
    case 'date': {
      if (!value) return null
      if (Number.isNaN(new Date(value).getTime())) throw new Error('Enter a valid date')
      return { value_date: String(value).slice(0, 10) }
    }
    case 'select': {
      if (value === '' || value == null) return null
      const option = options.find((o) => o.option_value === value)
      if (!option) throw new Error('The selected option is not valid for this field')
      return { value_text: value, option_ids: [Number(option.field_option_id)] }
    }
    case 'multi-select': {
      if (value === '' || value == null) return null
      if (!Array.isArray(value)) throw new Error('Select at least one option')
      const optionIds = []
      for (const selected of value) {
        const option = options.find((o) => o.option_value === selected)
        if (!option) throw new Error('One of the selected options is invalid for this field')
        optionIds.push(Number(option.field_option_id))
      }
      return { value_json: value, option_ids: optionIds }
    }
    case 'checkbox': {
      if (value === true) return { value_json: true }
      if (value === false) throw new Error('This condition must be accepted to continue')
      return null
    }
    case 'file': {
      if (value === '' || value == null) return null
      const fileId = Number(value)
      if (!Number.isInteger(fileId) || fileId <= 0) {
        throw new Error('Upload a valid file for this field')
      }
      return { file_id: fileId }
    }
    default:
      throw new Error('This field type is not supported yet')
  }
}

function makeSubmissionNumber(formId) {
  return `SUB-${String(formId)}-${randomBytes(4).toString('hex').toUpperCase()}`
}

/** Projects one stored submission into the responses-hub shape. */
function toResponseSubmission(submission) {
  return {
    submission_id: Number(submission.submission_id),
    submission_number: submission.submission_number,
    applicant_name_snapshot: submission.applicant_name_snapshot,
    applicant_email_snapshot: submission.applicant_email_snapshot,
    status: submission.status,
    submitted_at: submission.submitted_at,
    withdrawn_at: submission.withdrawn_at,
    reviewed_at: submission.reviewed_at,
    answers: (submission.answers || []).map((answer) => ({
      answer_id: Number(answer.answer_id),
      field_id: Number(answer.field_id),
      field_key: answer.field_key,
      label: answer.label,
      field_type: answer.field_type,
      value_text: answer.value_text,
      value_number: answer.value_number != null ? Number(answer.value_number) : null,
      value_date: answer.value_date,
      value_json: answer.value_json,
      file_id: answer.file_id != null ? Number(answer.file_id) : null,
      file_name: answer.file_name ?? null,
      file_url: answer.file_url ?? null,
      options: answer.options || [],
    })),
  }
}

/** GET /forms/:formKey/responses — the administration responses hub. */
export async function getFormResponses(formKey) {
  const data = await submissionRepo.findFormResponses(formKey)
  if (!data) {
    throw ApiError.notFound(`Form "${formKey}" was not found.`)
  }

  const { form, submissions } = data
  const byStatus = {}
  for (const submission of submissions) {
    const status = submission.status || 'SUBMITTED'
    byStatus[status] = (byStatus[status] || 0) + 1
  }

  const now = Date.now()
  const effectiveStatus =
    form.status === 'ACTIVE' && form.closing_time && new Date(form.closing_time).getTime() < now
      ? 'CLOSED'
      : form.status

  return {
    form: {
      form_id: Number(form.form_id),
      form_key: form.form_key,
      form_name: form.form_name,
      form_description: form.form_description,
      form_type: form.form_type,
      opening_time: form.opening_time,
      closing_time: form.closing_time,
      status: effectiveStatus,
      stored_status: form.status,
    },
    metrics: { total: submissions.length, by_status: byStatus },
    submissions: submissions.map(toResponseSubmission),
  }
}

/** GET /forms/:formKey/public — the applicant-facing definition. */
export async function getPublicForm(formKey) {
  const snapshot = await submissionRepo.findFillableForm(formKey)
  assertFillable(snapshot)
  return toFillableDefinition(snapshot)
}

/** POST /forms/:formKey/submissions — stores one applicant response. */
export async function submitPublicForm(formKey, body = {}) {
  const snapshot = await submissionRepo.findFillableForm(formKey)
  assertFillable(snapshot)

  const form = snapshot.form
  const fieldsByKey = new Map(snapshot.fields.map((field) => [field.field_key, field]))

  const applicantName =
    typeof body?.respondent?.name === 'string' && body.respondent.name.trim()
      ? body.respondent.name.trim()
      : null
  const applicantEmail = normalizeEmail(body?.respondent?.email)

  if (!Array.isArray(body?.answers)) {
    throw ApiError.badRequest('answers must be an array.', [
      { field: 'answers', message: 'answers is required' },
    ])
  }

  const details = []
  const seenKeys = new Set()
  const parsed = []

  for (const raw of body.answers) {
    const field = fieldsByKey.get(raw?.field_key)
    if (!field) {
      details.push({ field: raw?.field_key ?? 'unknown', message: 'Unknown field key' })
      continue
    }
    if (seenKeys.has(field.field_key)) {
      details.push({ field: field.field_key, message: 'answered more than once' })
      continue
    }
    seenKeys.add(field.field_key)

    try {
      const answer = validateAnswer(field, raw?.value)
      parsed.push({ field_key: field.field_key, ...answer })
    } catch (error) {
      details.push({ field: field.field_key, message: error.message })
    }
  }

  for (const field of snapshot.fields) {
    const answered = parsed.some((entry) => entry.field_key === field.field_key)
    if (field.required_flag && !answered) {
      details.push({ field: field.field_key, message: `${field.label} is required` })
    }
  }

  if (details.length > 0) {
    throw ApiError.badRequest('The submitted answers are invalid.', details)
  }

  return prisma.$transaction(async (tx) => {
    const referencedFileIds = parsed
      .filter((entry) => entry.file_id != null)
      .map((entry) => entry.file_id)

    if (referencedFileIds.length > 0) {
      const activeIds = new Set(
        await fileRepo.findActiveFileIds(referencedFileIds, tx),
      )
      const missing = referencedFileIds.filter((id) => !activeIds.has(id))
      if (missing.length > 0) {
        throw ApiError.badRequest('One or more uploaded files could not be found.', [
          { field: 'file', message: `Unknown or inactive file ids: ${missing.join(', ')}` },
        ])
      }
    }

    if (
      applicantEmail &&
      !form.settings?.allow_multiple_submissions &&
      (await submissionRepo.submissionExistsForEmail(form.form_id, applicantEmail, tx))
    ) {
      throw ApiError.conflict('You have already submitted this form.', [
        {
          field: 'respondent.email',
          message: 'A submission with this email already exists',
        },
      ])
    }

    const submission = await submissionRepo.insertSubmission(
      {
        formId: form.form_id,
        applicantName,
        applicantEmail,
        submissionNumber: makeSubmissionNumber(form.form_id),
      },
      tx,
    )

    const answerRows = parsed
      .filter(
        (entry) =>
          entry.value_text != null ||
          entry.value_number != null ||
          entry.value_date != null ||
          entry.value_json != null ||
          entry.file_id != null,
      )
      .map((entry) => {
        const field = fieldsByKey.get(entry.field_key)
        return {
          field_id: Number(field.field_id),
          value_text: entry.value_text ?? null,
          value_number: entry.value_number ?? null,
          value_date: entry.value_date ?? null,
          value_json: entry.value_json ?? null,
          file_id: entry.file_id ?? null,
          field_key_snapshot: entry.field_key,
          field_label_snapshot: field.label,
          field_type_snapshot: field.field_type,
          option_ids: entry.option_ids ?? [],
        }
      })

    const storedAnswers = await submissionRepo.insertAnswers(
      submission.submission_id,
      answerRows,
      tx,
    )

    const optionEntries = []
    storedAnswers.forEach((stored, index) => {
      for (const optionId of answerRows[index].option_ids) {
        optionEntries.push({ answer_id: stored.answer_id, field_option_id: optionId })
      }
    })
    await submissionRepo.insertAnswerOptions(optionEntries, tx)

    // Keep adm_application_status_history complete by recording the initial
    // submission status (from_status is NULL because there was no prior state).
    await submissionRepo.insertStatusHistory(
      {
        submissionId: submission.submission_id,
        fromStatus: null,
        toStatus: 'SUBMITTED',
        changedByUserId: null,
        reason: 'Application submitted',
      },
      tx,
    )

    return {
      form_key: form.form_key,
      form_name: form.form_name,
      submission_number: submission.submission_number,
      submitted_at: submission.submitted_at,
      confirmation_message:
        form.settings?.confirmation_message || 'Thank you for your response.',
    }
  })
}

export default { getPublicForm, submitPublicForm, getFormResponses }