import * as eventRepo from '../repositories/eventRepository.js'
import * as formRepo from '../repositories/registrationFormRepository.js'
import {
  OPTION_BASED_FIELD_TYPES,
  validateAndBuildAnswers,
  validateFieldInput,
  validateOptionInput,
  validateParticipantInput,
  validateReorderPayload,
} from '../validators/registrationFormValidator.js'

function httpError(statusCode, message, details = null) {
  const err = new Error(message)
  err.statusCode = statusCode
  if (details) err.details = details
  return err
}

function handlePgError(error) {
  if (error.code === '23505') {
    if (error.constraint === 'uk_evt_registration_fields_key') {
      throw httpError(409, 'A field with this field key already exists for this event.')
    }
    if (error.constraint === 'uk_evt_registration_field_options_value') {
      throw httpError(409, 'An option with this value already exists for this field.')
    }
    if (error.constraint === 'uk_evt_registrations_participant_event') {
      throw httpError(409, 'This email is already registered for this event.')
    }
    throw httpError(409, 'Duplicate record conflicts with an existing entry.')
  }
  if (error.code === '23503') {
    throw httpError(409, 'Cannot remove this record because historical data depends on it. Deactivate it instead.')
  }
  throw error
}

async function ensureEventExists(eventId) {
  const event = await eventRepo.findEventById(eventId)
  if (!event) {
    throw httpError(404, 'Event not found.')
  }
  return event
}

export async function listEvents() {
  return eventRepo.findAllEvents()
}

export async function getEvent(eventId) {
  return ensureEventExists(eventId)
}

export async function getRegistrationForm(eventId, { publicOnly = false } = {}) {
  const event = await ensureEventExists(eventId)
  const fields = await formRepo.findFieldsByEventId(eventId, { publicOnly })
  return { event, fields }
}

export async function createField(eventId, payload) {
  await ensureEventExists(eventId)
  const { field, options } = validateFieldInput(payload, { isUpdate: false })
  try {
    return await formRepo.createFieldWithOptions(eventId, field, options)
  } catch (error) {
    handlePgError(error)
  }
}

export async function updateField(eventId, fieldId, payload) {
  await ensureEventExists(eventId)
  const existing = await formRepo.findFieldById(eventId, fieldId)
  if (!existing) {
    throw httpError(404, 'Registration field not found.')
  }

  const { field } = validateFieldInput(payload, { isUpdate: true, existingField: existing })

  // Preserve historical meaning: do not silently change field_key or field_type once answers exist.
  if (existing.answer_count > 0) {
    if (field.field_key !== existing.field_key) {
      throw httpError(
        409,
        `Cannot change field key because ${existing.answer_count} answer(s) already reference this field. Create a new field instead.`,
      )
    }
    if (field.field_type !== existing.field_type) {
      throw httpError(
        409,
        `Cannot change field type because ${existing.answer_count} answer(s) already reference this field. Create a new field instead.`,
      )
    }
  }

  try {
    await formRepo.updateField(eventId, fieldId, field)
    return formRepo.findFieldById(eventId, fieldId)
  } catch (error) {
    handlePgError(error)
  }
}

export async function setFieldStatus(eventId, fieldId, status) {
  await ensureEventExists(eventId)
  const normalized = String(status || '').trim().toUpperCase()
  if (!['ACTIVE', 'INACTIVE'].includes(normalized)) {
    throw httpError(400, 'status must be ACTIVE or INACTIVE.')
  }
  const existing = await formRepo.findFieldById(eventId, fieldId)
  if (!existing) {
    throw httpError(404, 'Registration field not found.')
  }
  await formRepo.updateFieldStatus(eventId, fieldId, normalized)
  return formRepo.findFieldById(eventId, fieldId)
}

export async function deleteField(eventId, fieldId) {
  await ensureEventExists(eventId)
  const existing = await formRepo.findFieldById(eventId, fieldId)
  if (!existing) {
    throw httpError(404, 'Registration field not found.')
  }
  if (existing.answer_count > 0) {
    throw httpError(
      409,
      `Cannot permanently delete this field because ${existing.answer_count} answer(s) reference it. Deactivate it instead to preserve historical records.`,
    )
  }
  await formRepo.deleteFieldAndOptions(eventId, fieldId)
  return { deleted: true, field_id: existing.field_id }
}

export async function reorderFields(eventId, items) {
  await ensureEventExists(eventId)
  const validated = validateReorderPayload(items, 'field_id')
  await formRepo.reorderFields(eventId, validated)
  return formRepo.findFieldsByEventId(eventId)
}

export async function addOption(eventId, fieldId, payload) {
  await ensureEventExists(eventId)
  const field = await formRepo.findFieldById(eventId, fieldId)
  if (!field) throw httpError(404, 'Registration field not found.')
  if (!OPTION_BASED_FIELD_TYPES.has(field.field_type)) {
    throw httpError(400, `Options can only be added to SELECT, RADIO, or MULTI_SELECT fields.`)
  }
  const opt = validateOptionInput(payload)
  try {
    return await formRepo.createOption(fieldId, opt)
  } catch (error) {
    handlePgError(error)
  }
}

export async function updateOption(eventId, fieldId, optionId, payload) {
  await ensureEventExists(eventId)
  const field = await formRepo.findFieldById(eventId, fieldId)
  if (!field) throw httpError(404, 'Registration field not found.')
  const existing = await formRepo.findOptionById(fieldId, optionId)
  if (!existing) throw httpError(404, 'Field option not found.')

  const opt = validateOptionInput({
    option_label: payload.option_label ?? existing.option_label,
    option_value: payload.option_value ?? existing.option_value,
    sort_order: payload.sort_order ?? existing.sort_order,
    active: payload.active ?? existing.active,
  })

  if (opt.option_value !== existing.option_value) {
    const usageCount = await formRepo.countAnswersUsingOptionValue(fieldId, existing.option_value)
    if (usageCount > 0) {
      throw httpError(
        409,
        `Cannot change option value because ${usageCount} submitted answer(s) use it. You may update the label or deactivate this option instead.`,
      )
    }
  }

  try {
    return await formRepo.updateOption(fieldId, optionId, opt)
  } catch (error) {
    handlePgError(error)
  }
}

export async function setOptionStatus(eventId, fieldId, optionId, active) {
  await ensureEventExists(eventId)
  const field = await formRepo.findFieldById(eventId, fieldId)
  if (!field) throw httpError(404, 'Registration field not found.')
  const existing = await formRepo.findOptionById(fieldId, optionId)
  if (!existing) throw httpError(404, 'Field option not found.')
  return formRepo.updateOptionStatus(fieldId, optionId, Boolean(active))
}

export async function reorderOptions(eventId, fieldId, items) {
  await ensureEventExists(eventId)
  const field = await formRepo.findFieldById(eventId, fieldId)
  if (!field) throw httpError(404, 'Registration field not found.')
  const validated = validateReorderPayload(items, 'option_id')
  await formRepo.reorderOptions(fieldId, validated)
  return formRepo.findFieldById(eventId, fieldId)
}

export async function deleteOption(eventId, fieldId, optionId) {
  await ensureEventExists(eventId)
  const field = await formRepo.findFieldById(eventId, fieldId)
  if (!field) throw httpError(404, 'Registration field not found.')
  const existing = await formRepo.findOptionById(fieldId, optionId)
  if (!existing) throw httpError(404, 'Field option not found.')

  const usageCount = await formRepo.countAnswersUsingOptionValue(fieldId, existing.option_value)
  if (usageCount > 0) {
    throw httpError(
      409,
      `Cannot delete this option because ${usageCount} answer(s) reference it. Deactivate it instead.`,
    )
  }
  await formRepo.deleteOption(fieldId, optionId)
  return { deleted: true, option_id: existing.option_id }
}

export async function submitRegistration(eventId, payload) {
  await ensureEventExists(eventId)

  const participantResult = validateParticipantInput(payload?.participant)
  const activeFields = await formRepo.findFieldsByEventId(eventId, { publicOnly: true })
  const answersResult = validateAndBuildAnswers(activeFields, payload?.answers)

  if (!participantResult.valid || !answersResult.valid) {
    throw httpError(400, 'Please fix the highlighted validation errors.', {
      participantErrors: participantResult.errors,
      fieldErrors: answersResult.fieldErrors,
    })
  }

  try {
    return await formRepo.createRegistrationWithAnswers({
      eventId,
      participant: participantResult.data,
      answers: answersResult.preparedAnswers,
    })
  } catch (error) {
    handlePgError(error)
  }
}

export async function listRegistrationsWithAnswers(eventId) {
  const event = await ensureEventExists(eventId)
  const registrations = await formRepo.findRegistrationsWithAnswersByEventId(eventId)
  return { event, registrations }
}
