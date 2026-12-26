import { useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import Button from '../../../shared-features/frontend/components/Button.jsx'

const INPUT_BASE =
  'w-full rounded-sm border bg-surface-1 px-3.5 py-2.5 text-sm text-ink placeholder:text-faint transition duration-fast ease-standard focus:outline-none focus:ring-2 focus:ring-brand-500/70 focus:border-brand-500 disabled:cursor-not-allowed disabled:opacity-50'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateClientSide(participant, fields, answers, includeParticipant) {
  const participantErrors = {}
  const fieldErrors = {}

  if (includeParticipant) {
    if (!participant.full_name.trim()) {
      participantErrors.full_name = 'Full name is required.'
    }
    if (!participant.email.trim()) {
      participantErrors.email = 'Email address is required.'
    } else if (!EMAIL_REGEX.test(participant.email.trim())) {
      participantErrors.email = 'Please enter a valid email address.'
    }
  }

  for (const field of fields) {
    const key = field.field_key
    const rules = field.validation_rule || {}
    const val = answers[key]

    if (field.field_type === 'CHECKBOX') {
      if (field.required && !val) {
        fieldErrors[key] = `"${field.label}" must be checked.`
      }
      continue
    }

    if (field.field_type === 'MULTI_SELECT') {
      const selected = Array.isArray(val) ? val : []
      if (field.required && selected.length === 0) {
        fieldErrors[key] = `Please select at least one option.`
      } else if (selected.length > 0) {
        if (rules.minSelections !== undefined && selected.length < rules.minSelections) {
          fieldErrors[key] = `Select at least ${rules.minSelections} option(s).`
        }
        if (rules.maxSelections !== undefined && selected.length > rules.maxSelections) {
          fieldErrors[key] = `Select at most ${rules.maxSelections} option(s).`
        }
      }
      continue
    }

    const str = val === undefined || val === null ? '' : String(val).trim()
    if (!str) {
      if (field.required) {
        fieldErrors[key] = `"${field.label}" is required.`
      }
      continue
    }

    if (field.field_type === 'NUMBER') {
      const num = Number(str)
      if (Number.isNaN(num)) {
        fieldErrors[key] = 'Must be a valid number.'
      } else if (rules.integerOnly && !Number.isInteger(num)) {
        fieldErrors[key] = 'Must be a whole number.'
      } else if (rules.min !== undefined && num < rules.min) {
        fieldErrors[key] = `Must be at least ${rules.min}.`
      } else if (rules.max !== undefined && num > rules.max) {
        fieldErrors[key] = `Must be at most ${rules.max}.`
      }
    } else if (field.field_type === 'EMAIL' && !EMAIL_REGEX.test(str)) {
      fieldErrors[key] = 'Please enter a valid email address.'
    } else if (field.field_type === 'URL') {
      try {
        const parsed = new URL(str)
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Invalid')
      } catch {
        fieldErrors[key] = 'Enter a valid URL starting with http:// or https://.'
      }
    } else if (field.field_type === 'DATE') {
      if (rules.minDate && str < rules.minDate) {
        fieldErrors[key] = `Cannot be earlier than ${rules.minDate}.`
      } else if (rules.maxDate && str > rules.maxDate) {
        fieldErrors[key] = `Cannot be later than ${rules.maxDate}.`
      }
    } else {
      if (rules.minLength !== undefined && str.length < rules.minLength) {
        fieldErrors[key] = `Must be at least ${rules.minLength} characters.`
      }
      if (rules.maxLength !== undefined && str.length > rules.maxLength) {
        fieldErrors[key] = `Must be at most ${rules.maxLength} characters.`
      }
      if (rules.pattern) {
        try {
          if (!new RegExp(rules.pattern).test(str)) {
            fieldErrors[key] = rules.patternMessage || 'Does not match the required format.'
          }
        } catch {
          // ignore malformed regex safely
        }
      }
    }
  }

  return {
    valid: Object.keys(participantErrors).length === 0 && Object.keys(fieldErrors).length === 0,
    participantErrors,
    fieldErrors,
  }
}

/**
 * Participant-facing dynamic registration form renderer.
 * Supports both live submission mode and admin previewMode.
 */
function DynamicRegistrationForm({
  fields = [],
  onSubmit,
  submitting = false,
  previewMode = false,
  submitLabel = 'Submit Registration',
}) {
  const activeFields = useMemo(
    () =>
      fields
        .filter((f) => f.status === 'ACTIVE' && f.visibility === 'VISIBLE')
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [fields],
  )

  const [participant, setParticipant] = useState({ full_name: '', email: '', phone: '' })
  const [answers, setAnswers] = useState({})
  const [participantErrors, setParticipantErrors] = useState({})
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [previewSuccess, setPreviewSuccess] = useState(false)

  const setAnswerValue = (fieldKey, value) => {
    setAnswers((prev) => ({ ...prev, [fieldKey]: value }))
    setFieldErrors((prev) => {
      if (!prev[fieldKey]) return prev
      const next = { ...prev }
      delete next[fieldKey]
      return next
    })
    setPreviewSuccess(false)
  }

  const toggleMultiSelect = (fieldKey, optionValue) => {
    const current = Array.isArray(answers[fieldKey]) ? answers[fieldKey] : []
    const next = current.includes(optionValue)
      ? current.filter((v) => v !== optionValue)
      : [...current, optionValue]
    setAnswerValue(fieldKey, next)
  }

  const handleFormSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    setPreviewSuccess(false)

    const result = validateClientSide(participant, activeFields, answers, !previewMode)
    setParticipantErrors(result.participantErrors)
    setFieldErrors(result.fieldErrors)

    if (!result.valid) {
      setFormError('Please review the highlighted fields and try again.')
      return
    }

    if (previewMode) {
      setPreviewSuccess(true)
      return
    }

    try {
      await onSubmit({ participant, answers })
      setParticipant({ full_name: '', email: '', phone: '' })
      setAnswers({})
    } catch (err) {
      if (err.details?.participantErrors) setParticipantErrors(err.details.participantErrors)
      if (err.details?.fieldErrors) setFieldErrors(err.details.fieldErrors)
      setFormError(err.message || 'Unable to submit registration.')
    }
  }

  const renderFieldInput = (field) => {
    const id = `dyn-field-${field.field_key}`
    const rules = field.validation_rule || {}
    const error = fieldErrors[field.field_key]
    const borderClass = error ? 'border-danger' : 'border-edge hover:border-edge-strong'
    const value = answers[field.field_key]
    const activeOptions = (field.options || [])
      .filter((o) => o.active)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))

    switch (field.field_type) {
      case 'TEXTAREA':
        return (
          <textarea
            id={id}
            rows={4}
            value={value ?? ''}
            onChange={(e) => setAnswerValue(field.field_key, e.target.value)}
            placeholder={rules.placeholder || ''}
            maxLength={rules.maxLength || undefined}
            className={`${INPUT_BASE} ${borderClass} resize-y`}
            aria-invalid={Boolean(error)}
          />
        )

      case 'NUMBER':
        return (
          <input
            id={id}
            type="number"
            step={rules.integerOnly ? '1' : 'any'}
            min={rules.min ?? undefined}
            max={rules.max ?? undefined}
            value={value ?? ''}
            onChange={(e) => setAnswerValue(field.field_key, e.target.value)}
            placeholder={rules.placeholder || ''}
            className={`${INPUT_BASE} ${borderClass}`}
            aria-invalid={Boolean(error)}
          />
        )

      case 'DATE':
        return (
          <input
            id={id}
            type="date"
            min={rules.minDate || undefined}
            max={rules.maxDate || undefined}
            value={value ?? ''}
            onChange={(e) => setAnswerValue(field.field_key, e.target.value)}
            className={`${INPUT_BASE} ${borderClass}`}
            aria-invalid={Boolean(error)}
          />
        )

      case 'EMAIL':
        return (
          <input
            id={id}
            type="email"
            value={value ?? ''}
            onChange={(e) => setAnswerValue(field.field_key, e.target.value)}
            placeholder={rules.placeholder || 'name@example.com'}
            className={`${INPUT_BASE} ${borderClass}`}
            aria-invalid={Boolean(error)}
          />
        )

      case 'PHONE':
        return (
          <input
            id={id}
            type="tel"
            value={value ?? ''}
            onChange={(e) => setAnswerValue(field.field_key, e.target.value)}
            placeholder={rules.placeholder || '+880 1XXX-XXXXXX'}
            className={`${INPUT_BASE} ${borderClass}`}
            aria-invalid={Boolean(error)}
          />
        )

      case 'URL':
        return (
          <input
            id={id}
            type="url"
            value={value ?? ''}
            onChange={(e) => setAnswerValue(field.field_key, e.target.value)}
            placeholder={rules.placeholder || 'https://...'}
            className={`${INPUT_BASE} ${borderClass}`}
            aria-invalid={Boolean(error)}
          />
        )

      case 'SELECT':
        return (
          <select
            id={id}
            value={value ?? ''}
            onChange={(e) => setAnswerValue(field.field_key, e.target.value)}
            className={`${INPUT_BASE} ${borderClass}`}
            aria-invalid={Boolean(error)}
          >
            <option value="">{rules.placeholder || 'Select an option...'}</option>
            {activeOptions.map((opt) => (
              <option key={opt.option_id ?? opt.option_value} value={opt.option_value}>
                {opt.option_label}
              </option>
            ))}
          </select>
        )

      case 'RADIO':
        return (
          <div className="space-y-2 pt-1" role="radiogroup" aria-labelledby={`${id}-label`}>
            {activeOptions.length === 0 ? (
              <p className="text-xs text-subtle">No active options configured.</p>
            ) : (
              activeOptions.map((opt) => {
                const checked = value === opt.option_value
                return (
                  <label
                    key={opt.option_id ?? opt.option_value}
                    className={`flex cursor-pointer items-center gap-3 rounded-sm border px-3.5 py-2.5 text-sm transition duration-fast ease-standard ${
                      checked
                        ? 'border-brand-500/60 bg-brand-500/10 text-ink'
                        : 'border-edge-subtle bg-surface-1 text-muted hover:border-edge hover:text-ink'
                    }`}
                  >
                    <input
                      type="radio"
                      name={id}
                      value={opt.option_value}
                      checked={checked}
                      onChange={() => setAnswerValue(field.field_key, opt.option_value)}
                      className="size-4 accent-brand-500"
                    />
                    <span>{opt.option_label}</span>
                  </label>
                )
              })
            )}
          </div>
        )

      case 'MULTI_SELECT': {
        const selected = Array.isArray(value) ? value : []
        return (
          <div className="space-y-2 pt-1" role="group" aria-labelledby={`${id}-label`}>
            {activeOptions.length === 0 ? (
              <p className="text-xs text-subtle">No active options configured.</p>
            ) : (
              activeOptions.map((opt) => {
                const checked = selected.includes(opt.option_value)
                return (
                  <label
                    key={opt.option_id ?? opt.option_value}
                    className={`flex cursor-pointer items-center gap-3 rounded-sm border px-3.5 py-2.5 text-sm transition duration-fast ease-standard ${
                      checked
                        ? 'border-brand-500/60 bg-brand-500/10 text-ink'
                        : 'border-edge-subtle bg-surface-1 text-muted hover:border-edge hover:text-ink'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMultiSelect(field.field_key, opt.option_value)}
                      className="size-4 accent-brand-500"
                    />
                    <span>{opt.option_label}</span>
                  </label>
                )
              })
            )}
            {(rules.minSelections !== undefined || rules.maxSelections !== undefined) && (
              <p className="text-xs text-subtle">
                {rules.minSelections !== undefined && rules.maxSelections !== undefined
                  ? `Select between ${rules.minSelections} and ${rules.maxSelections} options.`
                  : rules.minSelections !== undefined
                    ? `Select at least ${rules.minSelections} option(s).`
                    : `Select up to ${rules.maxSelections} option(s).`}
              </p>
            )}
          </div>
        )
      }

      case 'CHECKBOX':
        return (
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-sm border px-3.5 py-3 text-sm transition duration-fast ease-standard ${
              value
                ? 'border-brand-500/60 bg-brand-500/10 text-ink'
                : 'border-edge-subtle bg-surface-1 text-muted hover:border-edge hover:text-ink'
            }`}
          >
            <input
              id={id}
              type="checkbox"
              checked={Boolean(value)}
              onChange={(e) => setAnswerValue(field.field_key, e.target.checked)}
              className="mt-0.5 size-4 accent-brand-500"
              aria-invalid={Boolean(error)}
            />
            <span>
              {field.label}
              {field.required && <span className="ml-1 text-danger">*</span>}
            </span>
          </label>
        )

      case 'TEXT':
      default:
        return (
          <input
            id={id}
            type="text"
            value={value ?? ''}
            onChange={(e) => setAnswerValue(field.field_key, e.target.value)}
            placeholder={rules.placeholder || ''}
            maxLength={rules.maxLength || undefined}
            className={`${INPUT_BASE} ${borderClass}`}
            aria-invalid={Boolean(error)}
          />
        )
    }
  }

  return (
    <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
      {previewMode && (
        <div className="flex items-start gap-3 rounded-md border border-info/30 bg-info/10 px-4 py-3 text-sm text-info">
          <Info size={18} className="mt-0.5 shrink-0" />
          <p>
            Live preview mode — only <strong className="font-semibold">active</strong> and{' '}
            <strong className="font-semibold">visible</strong> fields are shown below. Submissions
            validate locally and are not saved.
          </p>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{formError}</p>
        </div>
      )}

      {previewSuccess && (
        <div className="flex items-start gap-3 rounded-md border border-brand-500/40 bg-brand-500/10 px-4 py-3 text-sm text-brand-300">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <p>Preview validation passed! All required and formatted responses look good.</p>
        </div>
      )}

      {!previewMode && (
        <div className="rounded-lg border border-edge bg-surface-1 p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-display text-lg font-semibold text-ink">Participant Details</h2>
            <p className="mt-1 text-sm text-subtle">
              Basic contact information used to issue your event registration record.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="participant-full-name" className="mb-1.5 block text-sm font-medium text-ink">
                Full Name <span className="text-danger">*</span>
              </label>
              <input
                id="participant-full-name"
                type="text"
                value={participant.full_name}
                onChange={(e) => {
                  setParticipant((p) => ({ ...p, full_name: e.target.value }))
                  setParticipantErrors((p) => ({ ...p, full_name: undefined }))
                }}
                placeholder="Enter your full name"
                className={`${INPUT_BASE} ${
                  participantErrors.full_name ? 'border-danger' : 'border-edge hover:border-edge-strong'
                }`}
              />
              {participantErrors.full_name && (
                <p className="mt-1.5 text-xs text-danger">{participantErrors.full_name}</p>
              )}
            </div>

            <div>
              <label htmlFor="participant-email" className="mb-1.5 block text-sm font-medium text-ink">
                Email Address <span className="text-danger">*</span>
              </label>
              <input
                id="participant-email"
                type="email"
                value={participant.email}
                onChange={(e) => {
                  setParticipant((p) => ({ ...p, email: e.target.value }))
                  setParticipantErrors((p) => ({ ...p, email: undefined }))
                }}
                placeholder="you@aust.edu"
                className={`${INPUT_BASE} ${
                  participantErrors.email ? 'border-danger' : 'border-edge hover:border-edge-strong'
                }`}
              />
              {participantErrors.email && (
                <p className="mt-1.5 text-xs text-danger">{participantErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="participant-phone" className="mb-1.5 block text-sm font-medium text-ink">
                Phone Number <span className="text-xs font-normal text-subtle">(optional)</span>
              </label>
              <input
                id="participant-phone"
                type="tel"
                value={participant.phone}
                onChange={(e) => setParticipant((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+880 1XXX-XXXXXX"
                className={`${INPUT_BASE} border-edge hover:border-edge-strong`}
              />
            </div>
          </div>
        </div>
      )}

      {activeFields.length > 0 ? (
        <div className="rounded-lg border border-edge bg-surface-1 p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-display text-lg font-semibold text-ink">
              Event Registration Questions
            </h2>
            <p className="mt-1 text-sm text-subtle">
              Fields marked with <span className="text-danger">*</span> are required.
            </p>
          </div>
          <div className="space-y-5">
            {activeFields.map((field) => {
              const error = fieldErrors[field.field_key]
              const helpText = field.validation_rule?.helpText
              return (
                <div key={field.field_id ?? field.field_key}>
                  {field.field_type !== 'CHECKBOX' && (
                    <label
                      id={`dyn-field-${field.field_key}-label`}
                      htmlFor={`dyn-field-${field.field_key}`}
                      className="mb-1.5 block text-sm font-medium text-ink"
                    >
                      {field.label}
                      {field.required && <span className="ml-1 text-danger">*</span>}
                    </label>
                  )}
                  {renderFieldInput(field)}
                  {helpText && !error && (
                    <p className="mt-1.5 text-xs text-subtle">{helpText}</p>
                  )}
                  {error && (
                    <p className="mt-1.5 text-xs text-danger" role="alert">
                      {error}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-10 text-center">
          <p className="text-sm font-medium text-muted">No active registration fields configured yet.</p>
          <p className="mt-1 text-xs text-subtle">
            {previewMode
              ? 'Add and activate fields in the builder to see them rendered here.'
              : 'Participants can still submit basic registration details.'}
          </p>
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        <Button type="submit" loading={submitting}>
          {previewMode ? 'Test Preview Validation' : submitLabel}
        </Button>
      </div>
    </form>
  )
}

export default DynamicRegistrationForm
