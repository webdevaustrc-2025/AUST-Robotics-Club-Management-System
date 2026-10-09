import { Check, FileX } from 'lucide-react'
import cn from '../utils/cn.js'
import MultiSelect from './builder/MultiSelect.jsx'
import SingleSelect from './builder/SingleSelect.jsx'

const INPUT_CLS =
  'h-9 w-full rounded-[3px] border border-edge-strong bg-surface-2 px-3.5 text-sm text-ink placeholder:text-subtle transition-colors duration-base ease-standard outline-none focus:border-brand-500'

const LABEL_CLS = 'mb-1.5 block text-sm font-medium text-muted'

const HELPER_CLS = 'mt-1.5 text-[11px] text-subtle'

/**
 * One applicant-facing control (input/select/checkbox/...). Shared by the
 * published form (PublicFormPage) and the builder's live preview so the two
 * can never drift apart. Pass `disabled` for read-only previews.
 */
function FieldControl({ field, value, onChange, disabled }) {
  const required = field.required_flag

  switch (field.field_type) {
    case 'text':
    case 'number':
    case 'date':
      return (
        <input
          type={field.field_type}
          value={value === undefined ? '' : value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder || undefined}
          required={required}
          readOnly={disabled}
          tabIndex={disabled ? -1 : undefined}
          className={INPUT_CLS}
        />
      )
    case 'textarea':
      return (
        <textarea
          rows={4}
          value={value === undefined ? '' : value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder || undefined}
          required={required}
          readOnly={disabled}
          tabIndex={disabled ? -1 : undefined}
          className="w-full rounded-[3px] border border-edge-strong bg-surface-2 p-3.5 text-sm text-ink placeholder:text-subtle transition-colors duration-base ease-standard outline-none focus:border-brand-500"
        />
      )
    case 'select':
      return (
        <SingleSelect
          options={field.options}
          value={value === undefined ? '' : value}
          onChange={onChange}
          placeholder={field.placeholder || 'Select an option...'}
          disabled={disabled}
        />
      )
    case 'checkbox':
      return (
        <label
          className={cn(
            'flex min-h-9 items-center gap-3 rounded-[3px] border border-edge bg-surface-2 px-3.5 py-1.5 text-sm text-muted transition-colors duration-base ease-standard',
            disabled ? 'cursor-default' : 'cursor-pointer hover:bg-surface-3',
          )}
        >
          <span
            className={cn(
              'grid size-4.5 shrink-0 place-items-center rounded-[3px] border transition-colors duration-base ease-standard',
              value
                ? 'border-brand-500 bg-brand-500 text-white'
                : 'border-edge-strong bg-surface-3',
            )}
            aria-hidden="true"
          >
            <Check className="size-3" style={{ opacity: value ? 1 : 0 }} />
          </span>
          <input
            type="checkbox"
            checked={value === true}
            onChange={(event) => onChange(event.target.checked)}
            required={required}
            disabled={disabled}
            className="sr-only"
          />
          <span>{field.placeholder || field.label}</span>
        </label>
      )
    case 'multi-select':
      return (
        <MultiSelect
          options={field.options}
          value={Array.isArray(value) ? value : []}
          onChange={onChange}
          placeholder={field.placeholder || 'Select options...'}
          disabled={disabled}
        />
      )
    case 'file':
      return (
        <div
          aria-disabled="true"
          className="flex flex-col items-center justify-center rounded-[3px] border border-dashed border-edge-strong bg-surface-2/60 p-6 text-center"
        >
          <FileX className="mb-2 size-5 text-faint" aria-hidden="true" />
          <p className="text-sm font-medium text-muted">File upload is coming soon</p>
          <p className="mt-1 text-xs text-faint">This question can be skipped for now.</p>
        </div>
      )
    default:
      return null
  }
}

/** Full field block — label, description, control, help text. */
function PublicFieldControl({ field, value, onChange, disabled = false }) {
  const htmlId = field.field_key || field.id
  return (
    <div>
      <label className={LABEL_CLS} htmlFor={`field-${htmlId}`}>
        {field.label}
        {field.required_flag && <span className="ml-1 text-danger">*</span>}
      </label>
      {field.field_type === 'checkbox' && field.help_text && (
        <p className="mb-2 max-w-prose text-[11px] text-subtle">{field.help_text}</p>
      )}
      <div id={`field-${htmlId}`}>
        <FieldControl field={field} value={value} onChange={onChange} disabled={disabled} />
      </div>
      {field.help_text && field.field_type !== 'checkbox' && (
        <p className={HELPER_CLS}>{field.help_text}</p>
      )}
    </div>
  )
}

export default PublicFieldControl