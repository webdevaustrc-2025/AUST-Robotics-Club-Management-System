export const SUPPORTED_FIELD_TYPES = [
  'TEXT',
  'TEXTAREA',
  'EMAIL',
  'PHONE',
  'NUMBER',
  'DATE',
  'URL',
  'SELECT',
  'RADIO',
  'CHECKBOX',
  'MULTI_SELECT',
]

export const OPTION_BASED_FIELD_TYPES = new Set(['SELECT', 'RADIO', 'MULTI_SELECT'])

export const FIELD_STATUSES = new Set(['ACTIVE', 'INACTIVE'])
export const FIELD_VISIBILITIES = new Set(['VISIBLE', 'HIDDEN'])

const FIELD_KEY_REGEX = /^[a-z][a-z0-9_]{1,119}$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export function slugifyKey(input) {
  const cleaned = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120)

  if (!cleaned) return ''
  return /^[a-z]/.test(cleaned) ? cleaned : `field_${cleaned}`.slice(0, 120)
}

export function sanitizeValidationRule(rule, fieldType) {
  if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
    return null
  }

  const out = {}
  if (typeof rule.placeholder === 'string' && rule.placeholder.trim()) {
    out.placeholder = rule.placeholder.trim().slice(0, 200)
  }
  if (typeof rule.helpText === 'string' && rule.helpText.trim()) {
    out.helpText = rule.helpText.trim().slice(0, 400)
  }

  if (fieldType === 'TEXT' || fieldType === 'TEXTAREA' || fieldType === 'PHONE') {
    if (rule.minLength !== undefined && rule.minLength !== '' && rule.minLength !== null) {
      const n = Number(rule.minLength)
      if (!Number.isInteger(n) || n < 0) {
        throw createValidationError('minLength must be a non-negative integer')
      }
      out.minLength = n
    }
    if (rule.maxLength !== undefined && rule.maxLength !== '' && rule.maxLength !== null) {
      const n = Number(rule.maxLength)
      if (!Number.isInteger(n) || n < 1) {
        throw createValidationError('maxLength must be a positive integer')
      }
      out.maxLength = n
    }
    if (out.minLength !== undefined && out.maxLength !== undefined && out.minLength > out.maxLength) {
      throw createValidationError('minLength cannot be greater than maxLength')
    }
    if (typeof rule.pattern === 'string' && rule.pattern.trim()) {
      const pat = rule.pattern.trim().slice(0, 250)
      try {
        // Validate regex syntax before saving
        new RegExp(pat)
      } catch {
        throw createValidationError('pattern must be a valid regular expression')
      }
      out.pattern = pat
      if (typeof rule.patternMessage === 'string' && rule.patternMessage.trim()) {
        out.patternMessage = rule.patternMessage.trim().slice(0, 200)
      }
    }
  }

  if (fieldType === 'NUMBER') {
    if (rule.min !== undefined && rule.min !== '' && rule.min !== null) {
      const n = Number(rule.min)
      if (Number.isNaN(n)) throw createValidationError('min must be a valid number')
      out.min = n
    }
    if (rule.max !== undefined && rule.max !== '' && rule.max !== null) {
      const n = Number(rule.max)
      if (Number.isNaN(n)) throw createValidationError('max must be a valid number')
      out.max = n
    }
    if (out.min !== undefined && out.max !== undefined && out.min > out.max) {
      throw createValidationError('min cannot be greater than max')
    }
    if (rule.integerOnly === true) {
      out.integerOnly = true
    }
  }

  if (fieldType === 'DATE') {
    if (typeof rule.minDate === 'string' && rule.minDate.trim()) {
      if (!DATE_REGEX.test(rule.minDate.trim())) {
        throw createValidationError('minDate must be in YYYY-MM-DD format')
      }
      out.minDate = rule.minDate.trim()
    }
    if (typeof rule.maxDate === 'string' && rule.maxDate.trim()) {
      if (!DATE_REGEX.test(rule.maxDate.trim())) {
        throw createValidationError('maxDate must be in YYYY-MM-DD format')
      }
      out.maxDate = rule.maxDate.trim()
    }
    if (out.minDate && out.maxDate && out.minDate > out.maxDate) {
      throw createValidationError('minDate cannot be after maxDate')
    }
  }

  if (fieldType === 'MULTI_SELECT') {
    if (rule.minSelections !== undefined && rule.minSelections !== '' && rule.minSelections !== null) {
      const n = Number(rule.minSelections)
      if (!Number.isInteger(n) || n < 0) {
        throw createValidationError('minSelections must be a non-negative integer')
      }
      out.minSelections = n
    }
    if (rule.maxSelections !== undefined && rule.maxSelections !== '' && rule.maxSelections !== null) {
      const n = Number(rule.maxSelections)
      if (!Number.isInteger(n) || n < 1) {
        throw createValidationError('maxSelections must be a positive integer')
      }
      out.maxSelections = n
    }
    if (
      out.minSelections !== undefined &&
      out.maxSelections !== undefined &&
      out.minSelections > out.maxSelections
    ) {
      throw createValidationError('minSelections cannot be greater than maxSelections')
    }
  }

  return Object.keys(out).length > 0 ? out : null
}

export function createValidationError(message, details = null) {
  const err = new Error(message)
  err.statusCode = 400
  if (details) err.details = details
  return err
}

export function validateOptionInput(option, index = 0) {
  if (!option || typeof option !== 'object') {
    throw createValidationError(`Option at index ${index} must be an object`)
  }
  const optionLabel = String(option.option_label ?? '').trim()
  const rawValue = option.option_value !== undefined ? String(option.option_value).trim() : slugifyKey(optionLabel)
  if (!optionLabel) {
    throw createValidationError(`Option label is required for option #${index + 1}`)
  }
  if (!rawValue) {
    throw createValidationError(`Option value is required for "${optionLabel}"`)
  }
  if (optionLabel.length > 255 || rawValue.length > 255) {
    throw createValidationError('Option label and value must be 255 characters or fewer')
  }
  return {
    option_label: optionLabel,
    option_value: rawValue,
    sort_order: option.sort_order !== undefined ? Number(option.sort_order) : index,
    active: option.active !== undefined ? Boolean(option.active) : true,
  }
}

export function validateFieldInput(payload, { isUpdate = false, existingField = null } = {}) {
  const label = String(payload.label ?? existingField?.label ?? '').trim()
  if (!label) {
    throw createValidationError('Field label is required')
  }
  if (label.length > 255) {
    throw createValidationError('Field label must be 255 characters or fewer')
  }

  const fieldType = String(payload.field_type ?? existingField?.field_type ?? '').trim().toUpperCase()
  if (!SUPPORTED_FIELD_TYPES.includes(fieldType)) {
    throw createValidationError(`Unsupported field type "${fieldType}". Supported: ${SUPPORTED_FIELD_TYPES.join(', ')}`)
  }

  const rawKey = payload.field_key !== undefined ? payload.field_key : existingField?.field_key ?? slugifyKey(label)
  const fieldKey = String(rawKey || '').trim().toLowerCase()
  if (!FIELD_KEY_REGEX.test(fieldKey)) {
    throw createValidationError(
      'field_key must start with a letter and contain only lowercase letters, numbers, and underscores (2-120 chars)',
    )
  }

  const visibility = String(payload.visibility ?? existingField?.visibility ?? 'VISIBLE').trim().toUpperCase()
  if (!FIELD_VISIBILITIES.has(visibility)) {
    throw createValidationError('visibility must be VISIBLE or HIDDEN')
  }

  const status = String(payload.status ?? existingField?.status ?? 'ACTIVE').trim().toUpperCase()
  if (!FIELD_STATUSES.has(status)) {
    throw createValidationError('status must be ACTIVE or INACTIVE')
  }

  const required = payload.required !== undefined ? Boolean(payload.required) : Boolean(existingField?.required)
  const sortOrder =
    payload.sort_order !== undefined && payload.sort_order !== null
      ? Number(payload.sort_order)
      : existingField?.sort_order

  if (sortOrder !== undefined && !Number.isInteger(sortOrder)) {
    throw createValidationError('sort_order must be an integer')
  }

  const validationRule =
    payload.validation_rule !== undefined
      ? sanitizeValidationRule(payload.validation_rule, fieldType)
      : existingField?.validation_rule ?? null

  let options = []
  if (!isUpdate && OPTION_BASED_FIELD_TYPES.has(fieldType)) {
    if (!Array.isArray(payload.options) || payload.options.length === 0) {
      throw createValidationError(`At least one option is required for ${fieldType} fields`)
    }
    const seen = new Set()
    options = payload.options.map((opt, idx) => {
      const validated = validateOptionInput(opt, idx)
      if (seen.has(validated.option_value)) {
        throw createValidationError(`Duplicate option value "${validated.option_value}"`)
      }
      seen.add(validated.option_value)
      return validated
    })
  }

  return {
    field: {
      field_key: fieldKey,
      label,
      field_type: fieldType,
      required,
      validation_rule: validationRule,
      sort_order: sortOrder,
      visibility,
      status,
    },
    options,
  }
}

export function validateReorderPayload(items, idKey) {
  if (!Array.isArray(items) || items.length === 0) {
    throw createValidationError('items array is required for reordering')
  }
  return items.map((item, idx) => {
    const id = Number(item?.[idKey])
    if (!Number.isInteger(id) || id <= 0) {
      throw createValidationError(`Invalid ${idKey} at index ${idx}`)
    }
    const sortOrder = item.sort_order !== undefined ? Number(item.sort_order) : idx
    if (!Number.isInteger(sortOrder)) {
      throw createValidationError(`Invalid sort_order at index ${idx}`)
    }
    return { [idKey]: id, sort_order: sortOrder }
  })
}

export function validateParticipantInput(participant) {
  const errors = {}
  const fullName = String(participant?.full_name ?? '').trim()
  const email = String(participant?.email ?? '').trim().toLowerCase()
  const phone = String(participant?.phone ?? '').trim()

  if (!fullName) {
    errors.full_name = 'Full name is required.'
  } else if (fullName.length > 200) {
    errors.full_name = 'Full name must be 200 characters or fewer.'
  }

  if (!email) {
    errors.email = 'Email address is required.'
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Please enter a valid email address.'
  }

  if (phone && phone.length > 50) {
    errors.phone = 'Phone number must be 50 characters or fewer.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      full_name: fullName,
      email,
      phone: phone || null,
      user_id: participant?.user_id ? Number(participant.user_id) : null,
    },
  }
}

/**
 * Validates submitted dynamic answers against active, visible fields for an event
 * and transforms each valid answer into the exact evt_registration_answers shape,
 * including immutable field snapshots.
 */
export function validateAndBuildAnswers(activeFields, submittedAnswers = {}) {
  const fieldErrors = {}
  const preparedAnswers = []

  const answerMap =
    submittedAnswers && typeof submittedAnswers === 'object' && !Array.isArray(submittedAnswers)
      ? submittedAnswers
      : {}

  for (const field of activeFields) {
    const key = field.field_key
    const rawValue = answerMap[key] !== undefined ? answerMap[key] : answerMap[String(field.field_id)]
    const rules = field.validation_rule || {}
    const type = field.field_type

    const snapshot = {
      field_id: field.field_id,
      field_key_snapshot: field.field_key,
      field_label_snapshot: field.label,
      field_type_snapshot: field.field_type,
      value_text: null,
      value_number: null,
      value_date: null,
      value_json: null,
      file_id: null,
    }

    if (type === 'CHECKBOX') {
      const checked = rawValue === true || rawValue === 'true' || rawValue === 1 || rawValue === '1'
      if (field.required && !checked) {
        fieldErrors[key] = `"${field.label}" must be checked.`
        continue
      }
      if (rawValue !== undefined && rawValue !== null && rawValue !== '') {
        snapshot.value_text = checked ? 'true' : 'false'
        snapshot.value_json = checked
        preparedAnswers.push(snapshot)
      }
      continue
    }

    if (type === 'MULTI_SELECT') {
      const values = Array.isArray(rawValue)
        ? rawValue.map((v) => String(v).trim()).filter(Boolean)
        : []
      const uniqueValues = [...new Set(values)]

      if (field.required && uniqueValues.length === 0) {
        fieldErrors[key] = `Please select at least one option for "${field.label}".`
        continue
      }
      if (uniqueValues.length === 0) continue

      const optionLookup = new Map(
        (field.options || []).filter((o) => o.active).map((o) => [o.option_value, o.option_label]),
      )
      const invalid = uniqueValues.filter((v) => !optionLookup.has(v))
      if (invalid.length > 0) {
        fieldErrors[key] = `Invalid option selected for "${field.label}".`
        continue
      }
      if (rules.minSelections !== undefined && uniqueValues.length < rules.minSelections) {
        fieldErrors[key] = `Select at least ${rules.minSelections} option(s) for "${field.label}".`
        continue
      }
      if (rules.maxSelections !== undefined && uniqueValues.length > rules.maxSelections) {
        fieldErrors[key] = `Select at most ${rules.maxSelections} option(s) for "${field.label}".`
        continue
      }

      const selectedSnapshots = uniqueValues.map((v) => ({
        option_value: v,
        option_label: optionLookup.get(v),
      }))
      snapshot.value_json = selectedSnapshots
      snapshot.value_text = selectedSnapshots.map((s) => s.option_label).join(', ')
      preparedAnswers.push(snapshot)
      continue
    }

    const strValue = rawValue === undefined || rawValue === null ? '' : String(rawValue).trim()
    if (!strValue) {
      if (field.required) {
        fieldErrors[key] = `"${field.label}" is required.`
      }
      continue
    }

    if (type === 'NUMBER') {
      const num = Number(strValue)
      if (Number.isNaN(num)) {
        fieldErrors[key] = `"${field.label}" must be a valid number.`
        continue
      }
      if (rules.integerOnly && !Number.isInteger(num)) {
        fieldErrors[key] = `"${field.label}" must be a whole number.`
        continue
      }
      if (rules.min !== undefined && num < rules.min) {
        fieldErrors[key] = `"${field.label}" must be at least ${rules.min}.`
        continue
      }
      if (rules.max !== undefined && num > rules.max) {
        fieldErrors[key] = `"${field.label}" must be at most ${rules.max}.`
        continue
      }
      snapshot.value_number = num
      snapshot.value_text = strValue
      preparedAnswers.push(snapshot)
      continue
    }

    if (type === 'DATE') {
      if (!DATE_REGEX.test(strValue)) {
        fieldErrors[key] = `"${field.label}" must be a valid date (YYYY-MM-DD).`
        continue
      }
      if (rules.minDate && strValue < rules.minDate) {
        fieldErrors[key] = `"${field.label}" cannot be earlier than ${rules.minDate}.`
        continue
      }
      if (rules.maxDate && strValue > rules.maxDate) {
        fieldErrors[key] = `"${field.label}" cannot be later than ${rules.maxDate}.`
        continue
      }
      snapshot.value_date = strValue
      snapshot.value_text = strValue
      preparedAnswers.push(snapshot)
      continue
    }

    if (type === 'SELECT' || type === 'RADIO') {
      const match = (field.options || []).find((o) => o.active && o.option_value === strValue)
      if (!match) {
        fieldErrors[key] = `Please choose a valid option for "${field.label}".`
        continue
      }
      snapshot.value_text = match.option_value
      snapshot.value_json = { option_value: match.option_value, option_label: match.option_label }
      preparedAnswers.push(snapshot)
      continue
    }

    if (type === 'EMAIL' && !EMAIL_REGEX.test(strValue)) {
      fieldErrors[key] = `Please enter a valid email address for "${field.label}".`
      continue
    }

    if (type === 'URL') {
      try {
        const parsed = new URL(strValue)
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          throw new Error('Invalid protocol')
        }
      } catch {
        fieldErrors[key] = `Please enter a valid URL (starting with http:// or https://) for "${field.label}".`
        continue
      }
    }

    if (rules.minLength !== undefined && strValue.length < rules.minLength) {
      fieldErrors[key] = `"${field.label}" must be at least ${rules.minLength} characters.`
      continue
    }
    if (rules.maxLength !== undefined && strValue.length > rules.maxLength) {
      fieldErrors[key] = `"${field.label}" must be at most ${rules.maxLength} characters.`
      continue
    }
    if (rules.pattern) {
      try {
        const regex = new RegExp(rules.pattern)
        if (!regex.test(strValue)) {
          fieldErrors[key] = rules.patternMessage || `"${field.label}" does not match the required format.`
          continue
        }
      } catch {
        // Ignore invalid stored regex safely
      }
    }

    snapshot.value_text = strValue
    preparedAnswers.push(snapshot)
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    preparedAnswers,
  }
}
