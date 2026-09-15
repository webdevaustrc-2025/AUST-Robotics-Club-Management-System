/**
 * Barebones demo data for the Admin Form Builder.
 *
 * Mirrors the shape of `adm_forms` + `adm_form_fields` (+ options) so the
 * builder can run without the backend. Wired to real API calls later.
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

const CHOICE_TYPES = ['select', 'checkbox', 'multi-select']

export function isChoiceType(type) {
  return CHOICE_TYPES.includes(type)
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

function randId() {
  return Math.random().toString(36).substring(2, 9)
}

export function fieldId() {
  return `f_${randId()}`
}

/** Short numeric suffix used for deduplicated field keys. */
export function randomSuffix() {
  return String(Math.floor(Math.random() * 900) + 100)
}

function makeField(overrides) {
  return {
    id: fieldId(),
    form_id: 'form_demo_001',
    field_key: '',
    label: 'Untitled Question',
    field_type: 'text',
    placeholder: '',
    help_text: '',
    sort_order: 1,
    step_index: 0,
    visibility: true,
    required_flag: false,
    status: 'ACTIVE',
    validation_rule: {},
    options: [],
    ...overrides,
  }
}

function makeOption(value, label, sortOrder) {
  return {
    id: `opt_${randId()}`,
    field_id: 'form_demo_001',
    value,
    label,
    sort_order: sortOrder,
    is_active: true,
  }
}

/** Seed mock form so the builder canvas is populated on first render. */
export function createMockForm() {
  return {
    id: 'form_demo_001',
    form_key: 'workshop-2026',
    name: 'Workshop Registration',
    description:
      'Tell us about yourself, your robotics background, and why you want to join this workshop.',
    form_type: 'Workshop',
    opening_window_start: null,
    opening_window_end: null,
    owner_id: 'user_demo',
    owner_name: 'Demo Admin',
    owner_email: 'admin@austrc.org',
    status: 'ACTIVE',
    settings: {
      allow_multiple_submissions: false,
      require_auth: false,
      confirmation_message: 'Thank you for applying. We will reach out to you soon.',
      steps: ['General Information', 'Technical Background', 'Declaration'],
    },
    fields: [
      makeField({
        field_key: 'full_name',
        label: 'Full Name',
        placeholder: 'Enter your full name',
        sort_order: 1,
        step_index: 0,
        required_flag: true,
      }),
      makeField({
        field_key: 'email_address',
        label: 'Email Address',
        field_type: 'text',
        placeholder: 'you@example.com',
        sort_order: 2,
        step_index: 0,
        required_flag: true,
        validation_rule: { min: 3, max: 255 },
      }),
      makeField({
        field_key: 'phone_number',
        label: 'Phone Number',
        field_type: 'number',
        placeholder: '+880 1XXX-XXXXXX',
        sort_order: 3,
        step_index: 0,
      }),
      makeField({
        field_key: 'department',
        label: 'Department',
        field_type: 'select',
        placeholder: 'Select your department',
        sort_order: 4,
        step_index: 0,
        required_flag: true,
        options: [
          makeOption('cse', 'Computer Science & Engineering', 1),
          makeOption('eee', 'Electrical & Electronic Engineering', 2),
          makeOption('me', 'Mechanical Engineering', 3),
          makeOption('other', 'Other', 4),
        ],
      }),
      makeField({
        field_key: 'portfolio_link',
        label: 'GitHub / Portfolio Link',
        placeholder: 'https://github.com/yourname',
        sort_order: 5,
        step_index: 0,
      }),
      makeField({
        field_key: 'technical_background',
        label: 'Technical Background',
        field_type: 'textarea',
        placeholder: 'Share your projects, tools, and robotics experience...',
        sort_order: 1,
        step_index: 1,
        required_flag: true,
        validation_rule: { min: 20, max: 2000 },
      }),
      makeField({
        field_key: 'areas_of_interest',
        label: 'Areas of Interest',
        field_type: 'multi-select',
        sort_order: 2,
        step_index: 1,
        options: [
          makeOption('ros', 'ROS / Robotics', 1),
          makeOption('embedded', 'Embedded Systems', 2),
          makeOption('cv', 'Computer Vision', 3),
          makeOption('ai', 'AI / ML', 4),
          makeOption('mech', 'Mechanical Design', 5),
        ],
      }),
      makeField({
        field_key: 'photo_upload',
        label: 'Attach your CV / Portfolio',
        field_type: 'file',
        placeholder: 'Drag and drop file here, or browse from computer',
        sort_order: 1,
        step_index: 2,
        validation_rule: { allowed_file_types: ['.pdf', '.docx'], max_file_size_mb: 10 },
      }),
      makeField({
        field_key: 'data_consent',
        label: 'I consent to AUSTRC processing my submission data.',
        field_type: 'checkbox',
        placeholder: 'I confirm and agree to this condition',
        sort_order: 2,
        step_index: 2,
        required_flag: true,
      }),
    ],
  }
}