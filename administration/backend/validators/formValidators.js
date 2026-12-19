const FIELD_TYPES = [
  'text',
  'textarea',
  'number',
  'date',
  'select',
  'checkbox',
  'multi-select',
  'file',
]

const FORM_STATUSES = ['DRAFT', 'ACTIVE', 'CLOSED']

const FIELD_STATUSES = ['ACTIVE', 'INACTIVE']

/**
 * Canonical Administration form types. Sole determiner of form purpose
 * (e.g. GM recruitment vs Sub-Exec recruitment). Add new values here when
 * new categories are introduced; no schema change required (adm_forms.form_type
 * is VARCHAR).
 */
const FORM_TYPES = [
  'general_member_recruitment',
  'sub_executive_recruitment',
  'workshop',
  'bootcamp',
  'other',
]

const FORM_KEY_PATTERN = /^[a-z0-9][a-z0-9-]*$/
const FIELD_KEY_PATTERN = /^[a-z0-9][a-z0-9_]*$/

const MAX_OPTIONS_PER_FIELD = 50

function asTrimmedString(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeFormKey(value) {
  return asTrimmedString(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .substring(0, 120)
}

function normalizeFieldKey(value) {
  return asTrimmedString(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/(^_|_$)+/g, '')
    .substring(0, 120)
}

function assertString(errors, value, field, { max, required = true }) {
  const text = asTrimmedString(value)

  if (!text) {
    if (required) errors.push({ field, message: `${field} is required` })
    return ''
  }

  if (max && text.length > max) {
    errors.push({ field, message: `${field} must be ${max} characters or fewer` })
  }

  return text
}

function assertEnum(errors, value, field, allowed, fallback) {
  const text = asTrimmedString(value).toUpperCase()

  if (!text) return fallback

  if (!allowed.includes(text)) {
    errors.push({ field, message: `${field} must be one of: ${allowed.join(', ')}` })
    return fallback
  }

  return text
}

function assertTimestamp(errors, value, field) {
  const text = asTrimmedString(value)

  if (!text) return null

  const parsed = new Date(text)
  if (Number.isNaN(parsed.getTime())) {
    errors.push({ field, message: `${field} must be a valid date-time` })
    return null
  }

  return parsed.toISOString()
}

/** Returns the object when it is a plain JSON object, otherwise null. */
function assertJsonObject(value) {
  if (value == null) return {}
  if (typeof value !== 'object' || Array.isArray(value)) return null
  return value
}

/**
 * Validates the create/update payload for a form (metadata only).
 * The builder saves fields through `validateFieldPayload`.
 */
function validateFormPayload(body = {}, { partial = false } = {}) {
  const errors = []
  const payload = {}

  if (body.form_key !== undefined || !partial) {
    // A missing key is derived from the title so the create form stays minimal.
    const key = normalizeFormKey(body.form_key || body.form_name || '')
    if (!key) {
      errors.push({
        field: 'form_key',
        message: 'form_key is required and cannot be derived from form_name',
      })
    } else if (!FORM_KEY_PATTERN.test(key)) {
      errors.push({
        field: 'form_key',
        message: 'form_key may only contain lowercase letters, numbers and hyphens',
      })
    } else {
      payload.form_key = key
    }
  }

  if (body.form_name !== undefined || !partial) {
    const name = assertString(errors, body.form_name, 'form_name', { max: 255 })
    if (name) payload.form_name = name
  }

  if (body.form_type !== undefined || !partial) {
    const rawType = asTrimmedString(body.form_type).toLowerCase()
    if (!rawType) {
      errors.push({ field: 'form_type', message: 'form_type is required' })
    } else if (!FORM_TYPES.includes(rawType)) {
      errors.push({
        field: 'form_type',
        message: `form_type must be one of: ${FORM_TYPES.join(', ')}`,
      })
    } else {
      payload.form_type = rawType
    }
  }

  if (body.form_description !== undefined) {
    payload.form_description = asTrimmedString(body.form_description) || null
  } else if (!partial) {
    payload.form_description = null
  }

  if (body.status !== undefined) {
    payload.status = assertEnum(errors, body.status, 'status', FORM_STATUSES, 'DRAFT')
  } else if (!partial) {
    payload.status = 'DRAFT'
  }

  if (body.opening_time !== undefined) {
    payload.opening_time = assertTimestamp(errors, body.opening_time, 'opening_time')
  }
  if (body.closing_time !== undefined) {
    payload.closing_time = assertTimestamp(errors, body.closing_time, 'closing_time')
  }

  if (payload.opening_time && payload.closing_time && payload.opening_time > payload.closing_time) {
    errors.push({ field: 'closing_time', message: 'closing_time must be after opening_time' })
  }

  if (body.settings !== undefined) {
    const settings = assertJsonObject(body.settings)
    if (settings === null) errors.push({ field: 'settings', message: 'settings must be an object' })
    else payload.settings = settings
  } else if (!partial) {
    payload.settings = {}
  }

  return { errors, payload }
}

/**
 * Validates a single dynamic field definition, including its choice options.
 */
function validateFieldPayload(body = {}, { index = 0 } = {}) {
  const errors = []
  const field = {}
  const path = `fields[${index}]`

  const fieldId = body.field_id ?? body.id
  if (fieldId != null && !Number.isNaN(Number(fieldId))) {
    field.field_id = Number(fieldId)
  }

  const key = normalizeFieldKey(body.field_key)
  if (!key) errors.push({ field: `${path}.field_key`, message: 'field_key is required' })
  else if (!FIELD_KEY_PATTERN.test(key)) {
    errors.push({
      field: `${path}.field_key`,
      message: 'field_key may only contain lowercase letters, numbers and underscores',
    })
  } else field.field_key = key

  const label = assertString(errors, body.label, `${path}.label`, { max: 255 })
  if (label) field.label = label

  const fieldType = asTrimmedString(body.field_type).toLowerCase()
  if (!fieldType) {
    errors.push({ field: `${path}.field_type`, message: 'field_type is required' })
  } else if (!FIELD_TYPES.includes(fieldType)) {
    errors.push({
      field: `${path}.field_type`,
      message: `field_type must be one of: ${FIELD_TYPES.join(', ')}`,
    })
  } else field.field_type = fieldType

  field.sort_order = Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0
  field.required_flag = Boolean(body.required_flag)
  field.status = assertEnum(errors, body.status, `${path}.status`, FIELD_STATUSES, 'ACTIVE')
  field.visibility =
    body.visibility === true || body.visibility === 'VISIBLE'
      ? 'VISIBLE'
      : body.visibility === false || body.visibility === 'HIDDEN'
        ? 'HIDDEN'
        : 'VISIBLE'

  const validation = assertJsonObject(body.validation_rule)
  if (validation === null) {
    errors.push({ field: `${path}.validation_rule`, message: 'validation_rule must be an object' })
  } else {
    field.validation_rule = validation
  }

  // Builder-only presentation data has no dedicated column, so it is nested
  // inside the field's JSONB contract alongside its validation rules.
  field.presentation = {
    placeholder: asTrimmedString(body.placeholder) || null,
    help_text: asTrimmedString(body.help_text) || null,
    step_index: Number.isFinite(Number(body.step_index)) ? Number(body.step_index) : 0,
  }

  // A boolean consent checkbox legitimately carries no choices.
  const needsOptions = ['select', 'multi-select'].includes(field.field_type)
  const rawOptions = Array.isArray(body.options) ? body.options : []
  const options = []
  const seenValues = new Set()

  if (rawOptions.length > MAX_OPTIONS_PER_FIELD) {
    errors.push({
      field: `${path}.options`,
      message: `A field may not have more than ${MAX_OPTIONS_PER_FIELD} options`,
    })
  }

  rawOptions.forEach((raw, optionIndex) => {
    const optionErrors = []
    const optionLabel = assertString(optionErrors, raw?.label, `${path}.options[${optionIndex}].label`, {
      max: 255,
    })
    const optionValue = normalizeFieldKey(raw?.value) || normalizeFieldKey(optionLabel)

    if (optionErrors.length > 0) errors.push(...optionErrors)
    if (!optionLabel) return
    if (!optionValue) {
      errors.push({
        field: `${path}.options[${optionIndex}].value`,
        message: 'option value is required',
      })
      return
    }
    if (seenValues.has(optionValue)) {
      errors.push({
        field: `${path}.options[${optionIndex}].value`,
        message: `Duplicate option value "${optionValue}"`,
      })
      return
    }
    seenValues.add(optionValue)

    options.push({
      option_value: optionValue,
      option_label: optionLabel,
      sort_order: Number.isFinite(Number(raw?.sort_order)) ? Number(raw.sort_order) : optionIndex,
      active: raw?.active === undefined ? raw?.is_active !== false : Boolean(raw.active),
    })
  })

  if (needsOptions && options.length === 0) {
    errors.push({
      field: `${path}.options`,
      message: `${field.field_type} fields need at least one option`,
    })
  }
  if (!needsOptions) options.length = 0

  return { errors, field, options }
}

/**
 * Validates the whole builder document: form metadata plus its fields.
 */
function validateFormDefinition(body = {}) {
  const form = validateFormPayload(body, { partial: false })
  const errors = [...form.errors]
  const fields = []
  const seenFieldIds = new Set()
  const seenFieldKeys = new Set()

  const rawFields = Array.isArray(body.fields) ? body.fields : []

  rawFields.forEach((raw, index) => {
    const result = validateFieldPayload(raw, { index })
    errors.push(...result.errors)

    if (result.errors.length > 0) return
    if (seenFieldIds.has(result.field.field_id)) {
      errors.push({ field: `fields[${index}].field_id`, message: 'Duplicate field_id' })
      return
    }
    if (seenFieldKeys.has(result.field.field_key)) {
      errors.push({ field: `fields[${index}].field_key`, message: 'Duplicate field_key' })
      return
    }

    if (result.field.field_id) seenFieldIds.add(result.field.field_id)
    seenFieldKeys.add(result.field.field_key)
    fields.push(result)
  })

  return { errors, form: form.payload, fields }
}

export { validateFormPayload, validateFormDefinition }

export default {
  FIELD_TYPES,
  FORM_STATUSES,
  normalizeFormKey,
  normalizeFieldKey,
  validateFormPayload,
  validateFormDefinition,
}