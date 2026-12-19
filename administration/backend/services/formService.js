import ApiError from '../../../shared-features/backend/errors/ApiError.js'
import prisma from '../../../shared-features/backend/database/prisma.js'
import { validateFormDefinition, validateFormPayload } from '../validators/formValidators.js'
import * as repo from '../repositories/formRepository.js'

/**
 * Administration form business rules.
 *
 * Public for now (no authentication yet). `owner_user_id` falls back to the
 * first active `core_users` row so the existing NOT NULL + FK contract holds;
 * once authentication lands, the controller must pass the authenticated user.
 */

function assertNoErrors(errors) {
  if (errors.length > 0) {
    throw ApiError.badRequest('The form definition is invalid.', errors)
  }
}

/** Projects a stored field row into the builder's field shape. */
function toBuilderField(field, options) {
  const presentation = field.validation_rule?.presentation ?? {}

  return {
    field_id: Number(field.field_id),
    form_id: Number(field.form_id),
    field_key: field.field_key,
    label: field.label,
    field_type: field.field_type,
    placeholder: presentation.placeholder ?? '',
    help_text: presentation.help_text ?? '',
    step_index: presentation.step_index ?? 0,
    sort_order: field.sort_order,
    visibility: field.visibility === 'HIDDEN' ? false : true,
    required_flag: field.required_flag,
    status: field.status,
    validation_rule: stripPresentation(field.validation_rule),
    options: options.map((option) => ({
      field_option_id: option.field_option_id,
      field_id: option.field_id,
      value: option.option_value,
      label: option.option_label,
      sort_order: option.sort_order,
      is_active: option.active,
    })),
  }
}

function stripPresentation(validationRule) {
  if (!validationRule) return {}
  const rest = { ...validationRule }
  delete rest.presentation
  return rest
}

/**
 * Derive display/status from stored status + schedule.
 * An ACTIVE form whose closing time has passed is effectively closed.
 */
function effectiveStatus(form) {
  const now = Date.now()
  if (form.status === 'ACTIVE' && form.closing_time && new Date(form.closing_time).getTime() < now) {
    return 'CLOSED'
  }
  return form.status
}

/** Projects a form row into the list shape consumed by Form Management. */
function toFormSummary(form) {
  return {
    form_id: Number(form.form_id),
    id: Number(form.form_id),
    form_key: form.form_key,
    form_name: form.form_name,
    form_description: form.form_description,
    form_type: form.form_type,
    opening_time: form.opening_time,
    closing_time: form.closing_time,
    status: effectiveStatus(form),
    stored_status: form.status,
    settings: form.settings ?? {},
    field_count: form.field_count ?? 0,
    response_count: form.response_count ?? 0,
    created_at: form.created_at,
    updated_at: form.updated_at,
  }
}

/** Projects a form plus its fields into the full builder document. */
function toBuilderDocument(form, fields, options) {
  return {
    form_id: Number(form.form_id),
    form_key: form.form_key,
    form_name: form.form_name,
    form_description: form.form_description,
    form_type: form.form_type,
    opening_time: form.opening_time,
    closing_time: form.closing_time,
    status: effectiveStatus(form),
    stored_status: form.status,
    settings: form.settings ?? {},
    field_count: form.field_count ?? fields.length,
    response_count: form.response_count ?? 0,
    updated_at: form.updated_at,
    fields: fields.map((field) => toBuilderField(field, options.get(String(field.field_id)) || [])),
  }
}

async function resolveOwnerUserId(explicitOwnerId, tx) {
  if (explicitOwnerId) {
    const ownerId = Number(explicitOwnerId)
    if (!Number.isInteger(ownerId) || ownerId <= 0) {
      throw ApiError.badRequest('owner_user_id must be a positive integer.', [
        { field: 'owner_user_id', message: 'Invalid user id' },
      ])
    }
    return ownerId
  }

  // Placeholder ownership until authentication is implemented.
  const ownerId = await repo.findDefaultOwner(tx)
  if (!ownerId) {
    throw ApiError.unavailable(
      'No active core_users row exists to own new forms. Create a user first or send owner_user_id.',
    )
  }
  return ownerId
}

/** Lists every form with counts. Auto-closes expired ACTIVE forms for consistency. */
export async function getForms() {
  await repo.closeExpiredActiveForms().catch(() => {
    // non-fatal; display still uses effectiveStatus
  })
  const forms = await repo.listForms()
  return forms.map(toFormSummary)
}

/** Returns the full editable definition for one form. */
export async function getFormDefinition(formKey) {
  const definition = await repo.findFormDefinition(formKey)
  if (!definition) throw ApiError.notFound(`Form "${formKey}" was not found.`)
  return toBuilderDocument(definition.form, definition.fields, definition.options)
}

/** Creates a form (optionally with its first field set). */
export async function createForm(body = {}) {
  const { errors, form, fields } = validateFormDefinition(body)
  assertNoErrors(errors)

  return prisma.$transaction(async (tx) => {
    if (await repo.formKeyExists(form.form_key, tx)) {
      throw ApiError.conflict(`A form with key "${form.form_key}" already exists.`)
    }

    const ownerUserId = await resolveOwnerUserId(body.owner_user_id, tx)
    const created = await repo.insertForm(form, ownerUserId, tx)

    if (fields.length > 0) {
      const inserted = await repo.insertFields(
        created.form_id,
        fields.map((entry) => entry.field),
        tx,
      )

      const fieldIds = []
      const optionsByFieldId = new Map()
      for (const entry of fields) {
        const row = inserted.get(entry.field.field_key)
        const fieldId = Number(row?.field_id)
        fieldIds.push(fieldId)
        optionsByFieldId.set(fieldId, entry.options)
      }

      await repo.replaceFieldOptions(fieldIds, optionsByFieldId, tx)
    }

    return toFormSummary({ ...created, field_count: fields.length, response_count: 0 })
  })
}

/** Updates form metadata only, leaving fields untouched. */
export async function updateFormMetadata(formKey, body = {}) {
  const { errors, payload } = validateFormPayload(body, { partial: false })
  assertNoErrors(errors)

  return prisma.$transaction(async (tx) => {
    const existing = await repo.findFormByKey(formKey, tx)
    if (!existing) throw ApiError.notFound(`Form "${formKey}" was not found.`)

    if (payload.form_key !== existing.form_key) {
      const { rows } = await tx.query('SELECT 1 FROM adm_forms WHERE form_key = $1', [
        payload.form_key,
      ])
      if (rows.length > 0) {
        throw ApiError.conflict(`A form with key "${payload.form_key}" already exists.`)
      }
    }

    const updated = await repo.updateForm(existing.form_id, payload, tx)

    return toFormSummary({
      ...updated,
      field_count: await repo.countActiveFields(existing.form_id, tx),
      response_count: 0,
    })
  })
}

/**
 * Persists the whole builder document: form metadata, fields and options.
 * Fields removed from the builder are deactivated rather than deleted when
 * they carry answers, so historical submissions stay readable.
 */
export async function saveFormDefinition(formKey, body = {}) {
  const { errors, form, fields } = validateFormDefinition(body)
  assertNoErrors(errors)

  return prisma.$transaction(async (tx) => {
    // One statement returns the form, its fields and every save guard.
    const snapshot = await repo.findFormForSave(formKey, tx)
    if (!snapshot) throw ApiError.notFound(`Form "${formKey}" was not found.`)

    const existing = snapshot.form
    const guards = snapshot.guards
    const existingFields = snapshot.fields

    if (form.form_key !== existing.form_key && guards.hasSubmissions) {
      throw ApiError.conflict(
        'The form key cannot change once submissions exist; submissions reference the original key.',
      )
    }

    if (form.form_key !== existing.form_key) {
      const { rows } = await tx.query('SELECT 1 FROM adm_forms WHERE form_key = $1', [
        form.form_key,
      ])
      if (rows.length > 0) {
        throw ApiError.conflict(`A form with key "${form.form_key}" already exists.`)
      }
    }

const updated = await repo.updateForm(existing.form_id, form, tx)
  const ownedIds = new Set(existingFields.map((row) => Number(row.field_id)))

    const toUpdate = []
    const toInsert = []

    for (const entry of fields) {
      if (!entry.field.field_id) {
        toInsert.push(entry)
        continue
      }

      const fieldId = Number(entry.field.field_id)
      if (!ownedIds.has(fieldId)) {
        // A field id that does not belong to this form must not be reused.
        throw ApiError.conflict(
          `Field ${fieldId} does not belong to form "${existing.form_key}".`,
        )
      }
      toUpdate.push({ ...entry.field, field_id: fieldId })
    }

    // Reused fields are rewritten in place so `field_id` stays stable for
    // existing answers and submission snapshots.
    await repo.updateFields(existing.form_id, toUpdate, tx)

    let inserted = new Map()
    if (toInsert.length > 0) {
      inserted = await repo.insertFields(
        existing.form_id,
        toInsert.map((entry) => entry.field),
        tx,
      )
    }

    // Options are rewritten for every field that arrived in the document.
    const optionFieldIds = [
      ...toUpdate.map((field) => Number(field.field_id)),
      ...toInsert.map((entry) => Number(inserted.get(entry.field.field_key)?.field_id)),
    ]
    const optionsByFieldId = new Map()

    for (const entry of fields) {
      const key = entry.field.field_id
        ? Number(entry.field.field_id)
        : Number(inserted.get(entry.field.field_key)?.field_id)
      if (Number.isInteger(key)) optionsByFieldId.set(key, entry.options)
    }

    await repo.replaceFieldOptions(optionFieldIds, optionsByFieldId, tx)

    const keptIds = new Set([
      ...toUpdate.map((field) => Number(field.field_id)),
      ...toInsert.map((entry) => Number(inserted.get(entry.field.field_key)?.field_id)),
    ])

    const staleToDeactivate = []
    const staleToDelete = []

    for (const stale of existingFields) {
      const fieldId = Number(stale.field_id)
      if (keptIds.has(fieldId)) continue

      const answers = Number(guards.answerCounts[String(fieldId)] || 0)
      if (answers > 0 || guards.hasAnswers) {
        // Preserve history: keep the row so stored answers remain resolvable.
        staleToDeactivate.push(fieldId)
      } else {
        staleToDelete.push(fieldId)
      }
    }

    await repo.removeFields(staleToDeactivate, staleToDelete, tx)

    const refreshed = await repo.findFormDefinition(updated.form_key, tx)
    const submissionCount = guards.hasSubmissions ? existing.response_count ?? 0 : 0

    return toBuilderDocument(
      {
        ...refreshed.form,
        form_id: updated.form_id,
        form_key: updated.form_key,
        form_name: updated.form_name,
        form_description: updated.form_description,
        form_type: updated.form_type,
        opening_time: updated.opening_time,
        closing_time: updated.closing_time,
        status: updated.status,
        settings: updated.settings,
        response_count: submissionCount,
      },
      refreshed.fields,
      refreshed.options,
    )
  })
}

/** Deletes a form when it holds no submissions; otherwise refuses. */
export async function deleteForm(formKey) {
  return prisma.$transaction(async (tx) => {
    const existing = await repo.findFormByKey(formKey, tx)
    if (!existing) throw ApiError.notFound(`Form "${formKey}" was not found.`)

    if (await repo.formHasSubmissions(existing.form_id, tx)) {
      throw ApiError.conflict(
        `"${existing.form_name}" has submissions and cannot be deleted. Close it instead so its history is preserved.`,
      )
    }

    await repo.deleteForm(existing.form_id, tx)
    return { form_key: formKey, deleted: true }
  })
}

/** Applies one status to many forms (batch close/activate). */
export async function setFormStatuses(formIds = [], status) {
  const ids = formIds.map(Number).filter((id) => Number.isInteger(id) && id > 0)
  if (ids.length === 0) {
    throw ApiError.badRequest('form_ids must contain at least one valid id.', [
      { field: 'form_ids', message: 'No valid form ids supplied' },
    ])
  }

  const updated = await repo.updateStatuses(ids, status)
  return { updated: updated.length, status }
}

/**
 * Publishes a form so applicants can respond.
 *
 * Guards: the form must exist, hold at least one active field, and not have a
 * deadline that has already passed. The opening time is stamped on first publish
 * and the deadline is preserved as-is.
 */
export async function publishForm(formKey) {
  return prisma.$transaction(async (tx) => {
    const snapshot = await repo.findFormForSave(formKey, tx)
    if (!snapshot) throw ApiError.notFound(`Form "${formKey}" was not found.`)

    const { form } = snapshot
    const activeFields = snapshot.fields.filter((field) => field.status === 'ACTIVE')

    if (activeFields.length === 0) {
      throw ApiError.badRequest('Add at least one field before publishing this form.', [
        { field: 'fields', message: 'A form needs at least one active field to be published' },
      ])
    }

    if (form.closing_time && new Date(form.closing_time).getTime() < Date.now()) {
      throw ApiError.badRequest(
        'The application deadline has already passed. Update it before publishing.',
        [{ field: 'closing_time', message: 'closing_time must be in the future' }],
      )
    }

    const published = await repo.activateForm(form.form_id, tx)

    return toFormSummary({
      ...published,
      field_count: activeFields.length,
      response_count: form.response_count ?? 0,
    })
  })
}

/** Unpublishes a form by closing it, preserving its schedule and history. */
export async function unpublishForm(formKey) {
  return prisma.$transaction(async (tx) => {
    const existing = await repo.findFormByKey(formKey, tx)
    if (!existing) throw ApiError.notFound(`Form "${formKey}" was not found.`)

    const updated = await repo.setFormStatus(existing.form_id, 'CLOSED', tx)
    return toFormSummary({
      ...updated,
      field_count: existing.field_count ?? 0,
      response_count: existing.response_count ?? 0,
    })
  })
}

/** Copies a form definition into a new draft with a free key. */
export async function duplicateForm(formKey) {
  return prisma.$transaction(async (tx) => {
    const definition = await repo.findFormDefinition(formKey, tx)
    if (!definition) throw ApiError.notFound(`Form "${formKey}" was not found.`)

    const form = definition.form
    const nextKey = await repo.findAvailableFormKey(`${form.form_key}-copy`, tx)
    const source = { ...form, form_key: nextKey }

    const copy = await repo.duplicateForm(source, definition.fields, definition.options, tx)
    return toFormSummary({ ...copy, field_count: definition.fields.length, response_count: 0 })
  })
}

export default {
  getForms,
  getFormDefinition,
  createForm,
  updateFormMetadata,
  saveFormDefinition,
  deleteForm,
  setFormStatuses,
  publishForm,
  unpublishForm,
  duplicateForm,
}