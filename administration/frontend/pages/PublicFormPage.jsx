import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertTriangle, BadgeCheck, Send } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import Logo from '../../../shared-features/frontend/components/Logo.jsx'
import PublicFieldControl from '../components/PublicFieldControl.jsx'
import formService, { getErrorMessage } from '../services/formService.js'
import cn from '../utils/cn.js'

function isBlank(value) {
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

function PublicFormPage() {
  const { formKey } = useParams()
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [values, setValues] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [result, setResult] = useState(null)
  const [activeStep, setActiveStep] = useState(0)

  useEffect(() => {
    let cancelled = false

    formService
      .getPublic(formKey)
      .then((definition) => {
        if (!cancelled) setForm(definition)
      })
      .catch((error) => {
        if (!cancelled) setLoadError(getErrorMessage(error))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [formKey])

  // Collects application-status rows for the summary, grouped by step.
  const steps = useMemo(() => form?.settings?.steps ?? ['General Information'], [form])

  const fieldsByStep = useMemo(() => {
    const grouped = new Map(steps.map((_, index) => [index, []]))
    for (const field of form?.fields ?? []) {
      const index = field.step_index ?? 0
      if (!grouped.has(index)) grouped.set(index, [])
      grouped.get(index).push(field)
    }
    return [...grouped.values()].map((fields) =>
      [...fields].sort((a, b) => a.sort_order - b.sort_order),
    )
  }, [form, steps])

  const setValue = (fieldKey, value) => {
    setValues((prev) => ({ ...prev, [fieldKey]: value }))
  }

  const currentStep = Math.min(activeStep, Math.max(steps.length - 1, 0))
  const currentStepFields = fieldsByStep[currentStep] ?? []

  const validateBeforeSubmit = () => {
    for (const field of form.fields ?? []) {
      const value =
        field.field_type === 'checkbox' ? values[field.field_key] === true : values[field.field_key]

      if (field.field_type === 'checkbox' && field.required_flag && value !== true) {
        return `${field.label} is required.`
      }
      if (field.required_flag && isBlank(value)) {
        return `${field.label} is required.`
      }
    }
    return null
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return

    const validationMessage = validateBeforeSubmit()
    if (validationMessage) {
      setSubmitError(validationMessage)
      return
    }

    setSubmitting(true)
    setSubmitError(null)

    const answers = []
    for (const field of form.fields ?? []) {
      const raw = values[field.field_key]
      if (field.field_type === 'file') {
        // File answers persist the uploaded file id, not the file itself.
        if (raw?.file_id) answers.push({ field_key: field.field_key, value: raw.file_id })
        continue
      }
      if (field.field_type === 'checkbox') {
        if (raw === true) answers.push({ field_key: field.field_key, value: true })
        continue
      }
      if (!isBlank(raw)) answers.push({ field_key: field.field_key, value: raw })
    }

    try {
      const response = await formService.submitPublic(formKey, { answers })
      setResult(response)
    } catch (error) {
      setSubmitError(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      {/* Simple public header */}
      <header className="border-b border-edge-subtle bg-surface-1">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-5">
          <Logo size="sm" />
          <a
            href="/"
            className="flex items-center gap-1.5 rounded-[3px] px-3 py-2 text-xs font-medium text-brand-400 transition-colors duration-base ease-standard hover:bg-surface-2 hover:text-ink"
          >
            Visit the club platform
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-14">
        {loading && <Loader label="Loading application form" />}

        {!loading && loadError && (
          <div className="flex flex-col items-center justify-center gap-4 rounded-md border border-edge bg-surface-1 px-6 py-14 text-center">
            <span className="grid size-12 place-items-center rounded-full border border-danger/40 bg-danger/15 text-danger">
              <AlertTriangle className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-lg font-bold text-ink">Form not available</h1>
              <p className="mx-auto mt-1.5 max-w-sm text-xs text-subtle">{loadError}</p>
            </div>
            <Button to="/" variant="secondary" size="sm">
              Back to home
            </Button>
          </div>
        )}

        {!loading && !loadError && result && (
          <div className="overflow-hidden rounded-md border border-brand-500/40 bg-surface-1 shadow-sm">
            <div className="border-b border-brand-500/30 bg-brand-500/10 px-6 py-5 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full border border-brand-500/40 bg-brand-500/15 text-brand-400">
                <BadgeCheck className="size-6" aria-hidden="true" />
              </span>
              <h1 className="mt-3 font-display text-xl font-bold text-ink">
                Application received
              </h1>
            </div>
            <div className="px-6 py-5">
              <p className="text-sm leading-relaxed text-muted">
                {result.confirmation_message ||
                  'Thank you for your response. We will be in touch soon.'}
              </p>
              <div className="mt-5 border-t border-edge-subtle pt-4">
                <Button to="/" variant="secondary" size="sm">
                  Back to home
                </Button>
              </div>
            </div>
          </div>
        )}

        {!loading && !loadError && !result && form && (
          <form onSubmit={handleSubmit} noValidate>
            <div className="rounded-md border border-edge bg-surface-1 shadow-sm">
              <div className="border-b border-edge-subtle px-6 py-6 sm:px-8">
                <div className="flex flex-wrap items-center gap-2">
                  {form.closing_time && (
                    <Badge variant="neutral">
                      Closes{' '}
                      {new Date(form.closing_time).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </Badge>
                  )}
                </div>
                <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-ink">
                  {form.form_name}
                </h1>
                {form.form_description && (
                  <p className="mt-2 max-w-prose text-sm leading-relaxed text-subtle">
                    {form.form_description}
                  </p>
                )}
              </div>

              <div className="space-y-6 px-6 py-8 sm:px-8">
                {/* Step pills — paginated navigation copied from the builder */}
                {steps.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto rounded-[3px] border border-edge bg-surface-2/40 p-1.5">
                    {steps.map((stepName, idx) => {
                      const isCurrent = currentStep === idx
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveStep(idx)}
                          aria-current={isCurrent ? 'step' : undefined}
                          className={cn(
                            'flex shrink-0 items-center gap-2 rounded-[3px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all duration-base ease-standard',
                            isCurrent
                              ? 'bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30'
                              : 'text-subtle hover:bg-surface-hover hover:text-muted',
                          )}
                        >
                          <span>Step {idx + 1}</span>
                        </button>
                      )
                    })}
                  </div>
                )}

                <div className="space-y-6">
                  {currentStepFields.map((field) => (
                    <PublicFieldControl
                      key={field.field_key}
                      field={field}
                      value={values[field.field_key]}
                      onChange={(next) => setValue(field.field_key, next)}
                      onFileUpload={(file) => formService.uploadFile(file)}
                    />
                  ))}
                </div>
              </div>

              <div className="border-t border-edge-subtle bg-surface-2/40 px-6 py-5 sm:px-8">
                {submitError && (
                  <div
                    role="alert"
                    className="mb-3 flex items-center gap-2 rounded-[3px] border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
                  >
                    <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={submitting}
                    size="sm"
                    className="bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30"
                  >
                    <Send className="size-3.5" aria-hidden="true" />
                    <span>Submit application</span>
                  </Button>
                </div>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}

export default PublicFormPage