/**
 * Shared field-shape helpers for the Admin Form Builder.
 *
 * The builder works with a client-side field id (`f_*`) until the definition is
 * saved; the backend then returns the real `adm_form_fields.field_id`, which the
 * builder keeps in sync so subsequent saves update rows instead of inserting
 * duplicates.
 */

export const FIELD_TYPE_OPTIONS = [
  { value: 'text', label: 'Single Line Text' },
  { value: 'textarea', label: 'Multiline Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown Select' },
  { value: 'checkbox', label: 'Checkbox (Boolean)' },
  { value: 'multi-select', label: 'Multi-Select List' },
  { value: 'file', label: 'File Upload' },
]

/**
 * Canonical Administration form types. Stored in `adm_forms.form_type`.
 * This is the sole determiner of what the form is (GM recruitment, Sub-Exec
 * recruitment, etc.). Add new types here when new form categories are needed.
 */
export const FORM_TYPE_OPTIONS = [
  { value: 'general_member_recruitment', label: 'General Member Recruitment' },
  { value: 'sub_executive_recruitment', label: 'Sub-Executive Recruitment' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'bootcamp', label: 'Bootcamp' },
  { value: 'other', label: 'Other' },
]

export const DEFAULT_FORM_TYPE = FORM_TYPE_OPTIONS[0].value

export function getFormTypeLabel(value) {
  return FORM_TYPE_OPTIONS.find((option) => option.value === value)?.label ?? value ?? '—'
}

const CHOICE_TYPES = ['select', 'multi-select']

export function isChoiceType(type) {
  return CHOICE_TYPES.includes(type)
}

function randId() {
  return Math.random().toString(36).substring(2, 9)
}

export function defaultOptions() {
  return [
    { id: `opt_${randId()}`, value: 'option_1', label: 'Option 1', sort_order: 1, is_active: true },
    { id: `opt_${randId()}`, value: 'option_2', label: 'Option 2', sort_order: 2, is_active: true },
  ]
}

export function defaultValidation(type) {
  if (type === 'file') {
    return { allowed_file_types: ['.pdf', '.docx', '.png'], max_file_size_mb: 10 }
  }
  return {}
}

export function fieldId() {
  return `f_${randId()}`
}

/**
 * Today's date at local end-of-day, used as the default application deadline so
 * a freshly created form closes at the end of the current day.
 */
export function defaultApplicationDeadline() {
  const date = new Date()
  date.setHours(23, 59, 0, 0)
  return date.toISOString()
}

/** Short numeric suffix used for deduplicated field keys. */
export function randomSuffix() {
  return String(Math.floor(Math.random() * 900) + 100)
}

/**
 * Shape of a form that has not been persisted yet.
 * `fields` is empty because every field lives in `adm_form_fields`, not JSONB.
 */
export function createEmptyForm() {
  return {
    form_id: null,
    form_key: '',
    form_name: '',
    form_description: '',
    form_type: DEFAULT_FORM_TYPE,
    opening_time: null,
    closing_time: defaultApplicationDeadline(),
    status: 'DRAFT',
    settings: {
      allow_multiple_submissions: false,
      require_auth: false,
      confirmation_message: 'Thank you for applying. We will reach out to you soon.',
      steps: ['General Information'],
    },
    fields: [],
  }
}

/** Maps an API form definition onto the builder's working shape. */
export function toBuilderForm(definition) {
  return {
    form_id: definition.form_id,
    form_key: definition.form_key,
    form_name: definition.form_name ?? '',
    form_description: definition.form_description ?? '',
    form_type: definition.form_type ?? DEFAULT_FORM_TYPE,
    opening_time: definition.opening_time ?? null,
    closing_time: definition.closing_time ?? null,
    status: definition.status ?? 'DRAFT',
    settings: {
      allow_multiple_submissions: false,
      require_auth: false,
      confirmation_message: '',
      steps: ['General Information'],
      ...(definition.settings ?? {}),
    },
    fields: (definition.fields ?? []).map((field) => ({
      id: field.field_id,
      field_key: field.field_key ?? '',
      label: field.label ?? '',
      field_type: field.field_type ?? 'text',
      placeholder: field.placeholder ?? '',
      help_text: field.help_text ?? '',
      sort_order: field.sort_order ?? 0,
      step_index: field.step_index ?? 0,
      visibility: field.visibility !== false,
      required_flag: Boolean(field.required_flag),
      status: field.status ?? 'ACTIVE',
      validation_rule: field.validation_rule ?? {},
      options: (field.options ?? []).map((option) => ({
        id: option.field_option_id,
        value: option.value,
        label: option.label,
        sort_order: option.sort_order ?? 0,
        is_active: option.is_active !== false,
      })),
    })),
  }
}

/**
 * Serialises the builder document for the definition save endpoint.
 * Fields with a numeric id are updates; the rest are inserts.
 */
export function toDefinitionPayload(form) {
  return {
    form_key: form.form_key,
    form_name: form.form_name,
    form_description: form.form_description || null,
    form_type: form.form_type,
    opening_time: form.opening_time || null,
    closing_time: form.closing_time || null,
    status: form.status,
    settings: form.settings ?? {},
    fields: (form.fields ?? []).map((field) => ({
      ...(typeof field.id === 'number' ? { field_id: field.id } : {}),
      field_key: field.field_key,
      label: field.label,
      field_type: field.field_type,
      placeholder: field.placeholder,
      help_text: field.help_text,
      sort_order: field.sort_order,
      step_index: field.step_index,
      visibility: field.visibility,
      required_flag: field.required_flag,
      status: field.status,
      validation_rule: field.validation_rule ?? {},
      options: (field.options ?? []).map((option) => ({
        value: option.value,
        label: option.label,
        sort_order: option.sort_order,
        active: option.is_active !== false,
      })),
    })),
  }
}

/** Derives a unique `form_key` from a human-readable form title. */
export function slugifyFormKey(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .substring(0, 120)
}

/** Derives a valid `field_key` from a label plus a short random suffix. */
export function slugifyFieldKey(label) {
  const base = (label || 'field')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/(^_|_$)+/g, '')
    .substring(0, 100)
  return `${base || 'field'}_${randomSuffix()}`
}