import {
  AlignLeft,
  Calendar,
  CheckSquare,
  ChevronDownSquare,
  CircleDot,
  Hash,
  Link2,
  ListChecks,
  Mail,
  Phone,
  Type,
} from 'lucide-react'

export const FIELD_TYPE_META = {
  TEXT: { label: 'Short Text', icon: Type, hasOptions: false, description: 'Single-line text input' },
  TEXTAREA: { label: 'Long Text', icon: AlignLeft, hasOptions: false, description: 'Multi-line text area' },
  EMAIL: { label: 'Email', icon: Mail, hasOptions: false, description: 'Email address with format check' },
  PHONE: { label: 'Phone', icon: Phone, hasOptions: false, description: 'Phone / contact number' },
  NUMBER: { label: 'Number', icon: Hash, hasOptions: false, description: 'Numeric value with optional min/max' },
  DATE: { label: 'Date', icon: Calendar, hasOptions: false, description: 'Date picker with optional range' },
  URL: { label: 'URL', icon: Link2, hasOptions: false, description: 'Website or portfolio link' },
  SELECT: { label: 'Dropdown', icon: ChevronDownSquare, hasOptions: true, description: 'Single choice from a dropdown menu' },
  RADIO: { label: 'Radio Group', icon: CircleDot, hasOptions: true, description: 'Single choice displayed as radio buttons' },
  CHECKBOX: { label: 'Checkbox', icon: CheckSquare, hasOptions: false, description: 'Single yes/no agreement checkbox' },
  MULTI_SELECT: { label: 'Multi-Select', icon: ListChecks, hasOptions: true, description: 'Multiple choices via checkboxes' },
}

export const FIELD_TYPE_OPTIONS = Object.entries(FIELD_TYPE_META).map(([value, meta]) => ({
  value,
  ...meta,
}))

export function isOptionFieldType(type) {
  return Boolean(FIELD_TYPE_META[type]?.hasOptions)
}

export function slugifyFieldKey(input) {
  const cleaned = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120)

  if (!cleaned) return ''
  return /^[a-z]/.test(cleaned) ? cleaned : `field_${cleaned}`.slice(0, 120)
}
