import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, Eye, EyeOff, FileCheck, Layers, Plus, Rocket, Save, Trash2, Upload, X } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import useMediaQuery from '../../../shared-features/frontend/hooks/useMediaQuery.js'
import formService, { getErrorMessage } from '../services/formService.js'
import cn from '../utils/cn.js'
import CanvasFieldItem from './builder/CanvasFieldItem.jsx'
import ComponentPalette from './builder/ComponentPalette.jsx'
import DateTimeInput from './DateTimeInput.jsx'
import MultiSelect from './builder/MultiSelect.jsx'
import FieldInspector from './builder/FieldInspector.jsx'
import Switch from './builder/Switch.jsx'
import {
  createEmptyForm,
  defaultOptions,
  defaultValidation,
  fieldId,
  slugifyFieldKey,
  slugifyFormKey,
  toBuilderForm,
  toDefinitionPayload,
} from './builder/formDefinition.js'

// Saving leaves the builder, so a successful save returns here.
const FORMS_ROUTE = '/administration/forms'

const TABS = [
  { key: 'fields', label: 'Fields' },
  { key: 'workflow', label: 'Workflow' },
  { key: 'settings', label: 'Permissions & Settings' },
]

const TAB_BUTTON = (active) =>
  cn(
    'h-7 px-3 rounded-[3px] text-xs font-medium transition-all duration-base ease-standard',
    active ? 'bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30' : 'text-subtle hover:text-muted',
  )

/** Minimal read-only control used by the applicant preview modal. */
function StaticFieldControl({ field }) {
  const inputCls =
    'h-11 w-full rounded-[3px] border border-edge-strong bg-surface-2 px-3.5 text-sm text-ink placeholder:text-subtle transition-colors duration-base ease-standard read-only:cursor-default'

  switch (field.field_type) {
    case 'text':
    case 'number':
    case 'date':
      return <input type={field.field_type} readOnly tabIndex={-1} className={inputCls} placeholder={field.placeholder} />
    case 'textarea':
      return (
        <textarea
          readOnly
          tabIndex={-1}
          rows={4}
          className="w-full rounded-[3px] border border-edge-strong bg-surface-2 p-3.5 text-sm text-ink placeholder:text-subtle"
          placeholder={field.placeholder}
        />
      )
    case 'select':
      return (
        <select
          readOnly
          tabIndex={-1}
          className={cn(inputCls, 'appearance-none pr-9 text-muted')}
          defaultValue=""
        >
          <option disabled>{field.placeholder || 'Select an option...'}</option>
          {(field.options || []).map((opt) => (
            <option key={opt.id} value={opt.value} className="bg-surface-2 text-ink">
              {opt.label}
            </option>
          ))}
        </select>
      )
    case 'checkbox':
      return (
        <label className="flex cursor-default items-center gap-3 rounded-[3px] border border-edge bg-surface-2 px-3.5 py-3 text-sm text-muted">
          <span className="grid size-4.5 shrink-0 place-items-center rounded-[3px] border border-edge-strong bg-surface-3">
            <Check className="size-3 text-transparent" aria-hidden="true" />
          </span>
          {field.placeholder || 'I confirm and agree to this condition'}
        </label>
      )
    case 'multi-select':
      return (
        <MultiSelect
          options={field.options || []}
          placeholder={field.placeholder || 'Select options...'}
        />
      )
    case 'file':
      return (
        <div className="flex flex-col items-center justify-center rounded-[3px] border border-dashed border-edge-strong bg-surface-2/60 p-6 text-center">
          <Upload className="mb-2 size-5 text-brand-400" aria-hidden="true" />
          <p className="text-sm font-medium text-muted">
            {field.placeholder || 'Drag and drop file here, or browse from computer'}
          </p>
          <p className="mt-1 text-xs text-faint">
            Supports{' '}
            {field.validation_rule?.allowed_file_types?.join(', ') || 'PDF, DOCX, PNG'} · Max{' '}
            {field.validation_rule?.max_file_size_mb || 10}MB
          </p>
        </div>
      )
    default:
      return null
  }
}

const PALETTE_FIRST_ITEM = { type: 'text', label: 'Single line' }

// Must match `adm_forms.status` values accepted by the backend validator.
const FORM_STATUS_OPTIONS = ['DRAFT', 'ACTIVE', 'CLOSED']

const FORM_LABEL = 'mb-1 block text-[11px] font-semibold text-muted'

const FORM_HELPER = 'mt-1 text-[10px] text-subtle'

const FORM_INPUT =
  'h-9 w-full rounded-[3px] border border-edge-strong bg-surface-2 px-2.5 text-xs text-ink placeholder:text-faint outline-none focus:border-brand-500'

/** Fully-immersive form builder backed by the Administration forms API. */
function FormBuilder() {
  const navigate = useNavigate()
  const { formId } = useParams()
  const isCreate = formId === 'new'
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  const [form, setForm] = useState(() => createEmptyForm())
  const [activeTab, setActiveTab] = useState('fields')
  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const [selectedFieldId, setSelectedFieldId] = useState(null)
  const [stepToDelete, setStepToDelete] = useState(null)
  const [fieldToDelete, setFieldToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(() => !isCreate)
  const [loadError, setLoadError] = useState(null)
  const [saveError, setSaveError] = useState(null)
  const [publishing, setPublishing] = useState(false)
  const [publishNotice, setPublishNotice] = useState(null)
  const [dragFieldId, setDragFieldId] = useState(null)
  const [dragOverFieldId, setDragOverFieldId] = useState(null)

  // New forms already hold the empty draft shape; existing ones load from the API.
  useEffect(() => {
    if (isCreate) return

    let cancelled = false

    formService
      .get(formId)
      .then((definition) => {
        if (!cancelled) setForm(toBuilderForm(definition))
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
  }, [formId, isCreate])

  useEffect(() => {
    if (isDesktop || !selectedFieldId) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedFieldId(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isDesktop, selectedFieldId])

  const steps = useMemo(() => {
    const configured = form.settings?.steps
    return configured && configured.length > 0 ? configured : ['General Information']
  }, [form.settings])

  const currentStep = Math.min(activeStepIndex, Math.max(steps.length - 1, 0))

  const fields = useMemo(() => form.fields || [], [form.fields])

  const currentStepFields = useMemo(
    () =>
      fields
        .filter((f) => (f.step_index ?? 0) === currentStep && f.status === 'ACTIVE')
        .sort((a, b) => a.sort_order - b.sort_order),
    [fields, currentStep],
  )

  const selectedField = useMemo(
    () => fields.find((f) => f.id === selectedFieldId) || null,
    [fields, selectedFieldId],
  )

  const addField = useCallback(
    (type, defaultLabel) => {
      const placeholder =
        type === 'number' ? '0' : type === 'date' ? 'YYYY-MM-DD' : 'Your response...'

      const newField = {
        id: fieldId(),
        field_key: slugifyFieldKey(defaultLabel),
        label: defaultLabel || 'Untitled Question',
        field_type: type,
        placeholder,
        help_text: '',
        sort_order: currentStepFields.length + 1,
        step_index: currentStep,
        visibility: true,
        required_flag: false,
        status: 'ACTIVE',
        validation_rule: defaultValidation(type),
        options: ['select', 'multi-select'].includes(type) ? defaultOptions() : [],
      }

      setForm((prev) => ({ ...prev, fields: [...(prev.fields || []), newField] }))
      setSelectedFieldId(newField.id)
    },
    [currentStepFields.length, currentStep],
  )

  const updateField = useCallback((changes) => {
    setForm((prev) => {
      if (!selectedFieldId) return prev
      return {
        ...prev,
        fields: (prev.fields || []).map((f) =>
          f.id === selectedFieldId ? { ...f, ...changes } : f,
        ),
      }
    })
  }, [selectedFieldId])

  const promptDeleteField = useCallback((field) => setFieldToDelete(field), [])

  const confirmDeleteField = () => {
    if (!fieldToDelete) return
    const targetId = fieldToDelete.id
    setDeleting(true)

    setForm((prev) => {
      const updated = (prev.fields || []).filter((f) => f.id !== targetId)
      if (selectedFieldId === targetId) {
        const next = updated.filter(
          (f) => (f.step_index ?? 0) === currentStep && f.status === 'ACTIVE',
        )
        setSelectedFieldId((next[0] || updated[0])?.id ?? null)
      }
      return { ...prev, fields: updated }
    })

    setFieldToDelete(null)
    setDeleting(false)
  }

  const handleSelectField = useCallback((id) => setSelectedFieldId(id), [])

  const handleDragStart = useCallback((id, e) => {
    e.dataTransfer?.setData('text/plain', String(id))
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
    setDragFieldId(id)
  }, [])

  const handleDragOverField = useCallback((id) => {
    setDragOverFieldId(id)
  }, [])

  const handleDragLeaveField = useCallback((id) => {
    setDragOverFieldId((cur) => (cur === id ? null : cur))
  }, [])

  const handleDragEnd = useCallback(() => {
    setDragFieldId(null)
    setDragOverFieldId(null)
  }, [])

  const reorderField = useCallback(
    (sourceId, targetId) => {
      setForm((prev) => {
        const stepFields = (prev.fields || [])
          .filter((f) => (f.step_index ?? 0) === currentStep && f.status === 'ACTIVE')
          .sort((a, b) => a.sort_order - b.sort_order)

        const from = stepFields.findIndex((f) => f.id === sourceId)
        const to = stepFields.findIndex((f) => f.id === targetId)
        if (from === -1 || to === -1) return prev

        const [moved] = stepFields.splice(from, 1)
        stepFields.splice(to, 0, moved)

        const orderById = Object.fromEntries(stepFields.map((item, idx) => [item.id, idx + 1]))
        return {
          ...prev,
          fields: (prev.fields || []).map((f) =>
            orderById[f.id] ? { ...f, sort_order: orderById[f.id] } : f,
          ),
        }
      })
    },
    [currentStep],
  )

  const handleDropField = useCallback(
    (id) => {
      const sourceId = dragFieldId
      setDragFieldId(null)
      setDragOverFieldId(null)
      if (sourceId && sourceId !== id) reorderField(sourceId, id)
    },
    [dragFieldId, reorderField],
  )

  const addStep = () => {
    setForm((prev) => {
      const nextSteps = [...steps, `Step ${steps.length + 1}`]
      return { ...prev, settings: { ...prev.settings, steps: nextSteps } }
    })
    setActiveStepIndex(steps.length)
  }

  const requestDeleteStep = useCallback((index) => setStepToDelete(index), [])

  const confirmDeleteStep = () => {
    if (stepToDelete == null || steps.length <= 1) return

    // Any fields assigned to the removed step are moved to the first step.
    const base = fields.reduce(
      (max, f) =>
        (f.step_index ?? 0) === 0 && f.status === 'ACTIVE'
          ? Math.max(max, f.sort_order || 0)
          : max,
      0,
    )
    let offset = 0
    const movedFields = fields.map((f) => {
      if ((f.step_index ?? 0) !== stepToDelete) return f
      offset += 1
      return { ...f, step_index: 0, sort_order: base + offset }
    })

    const nextSteps = steps.filter((_, idx) => idx !== stepToDelete)
    const newLength = nextSteps.length

    let nextActive = currentStep
    if (currentStep === stepToDelete) {
      nextActive = Math.min(stepToDelete, newLength - 1)
    } else if (currentStep > stepToDelete) {
      nextActive = currentStep - 1
    }

    setForm({ ...form, settings: { ...form.settings, steps: nextSteps }, fields: movedFields })
    setActiveStepIndex(nextActive)
    setStepToDelete(null)
  }

  /**
   * Persists the builder document. A new form is created first so it owns a real
   * `adm_forms` row (and therefore a `form_key`) before its fields are saved.
   */
  const handleSave = useCallback(async () => {
    if (saving || loading) return

    if (!form.form_name.trim()) {
      setSaveError('Give the form a title before saving.')
      return
    }

    setSaving(true)
    setSaveError(null)

    try {
      const definition = toDefinitionPayload({
        ...form,
        form_key: form.form_key?.trim() || slugifyFormKey(form.form_name),
      })

      if (isCreate || !form.form_id) {
        const created = await formService.create(definition)
        setSelectedFieldId(null)
        navigate(FORMS_ROUTE, {
          replace: true,
          state: { toast: `Created "${created.form_name}" as a draft` },
        })
        return
      }

      const saved = await formService.saveDefinition(form.form_key, definition)
      setSelectedFieldId(null)
      navigate(FORMS_ROUTE, {
        state: { toast: `Saved "${saved.form_name}"` },
      })
    } catch (error) {
      setSaveError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }, [saving, loading, form, isCreate, navigate])

  /**
   * Publishes or unpublishes the saved form. Publishing requires a persisted
   * form (so save first when drafting a new one); the server enforces the field
   * and deadline guards and returns the updated summary.
   */
  const handlePublish = useCallback(async () => {
    if (publishing || loading) return

    if (isCreate || !form.form_id) {
      setSaveError('Save the form as a draft before publishing it.')
      return
    }

    const wasActive = form.status === 'ACTIVE'
    setSaveError(null)
    setPublishNotice(null)
    setPublishing(true)

    try {
      const updated = wasActive
        ? await formService.unpublish(form.form_key)
        : await formService.publish(form.form_key)

      setForm((prev) => ({ ...prev, status: updated.status }))
      setPublishNotice(
        wasActive
          ? `"${updated.form_name}" is no longer accepting responses.`
          : `"${updated.form_name}" is now live and accepting responses.`,
      )
    } catch (error) {
      setSaveError(getErrorMessage(error))
    } finally {
      setPublishing(false)
    }
  }, [publishing, loading, isCreate, form.form_id, form.form_key, form.status])

  return (
    <div className="-mx-4 -mt-8 -mb-16 flex h-[calc(100dvh-4.25rem)] min-h-[560px] flex-col overflow-hidden bg-canvas sm:-mx-5 lg:-mx-8 xl:-mx-12">
      {/* Header */}
      <header className="flex h-14 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-edge-subtle bg-surface-1 px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-3 md:flex-1">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="grid size-8 shrink-0 place-items-center rounded-[3px] text-subtle transition-colors duration-base ease-standard hover:bg-surface-hover hover:text-ink"
            aria-label="Back"
            title="Back"
          >
            <X className="size-4" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate font-display text-xl font-bold tracking-tight text-ink">
              Form Builder
            </h1>
            <p className="truncate text-[11px] leading-none text-subtle">
              {isCreate
                ? 'Drafting a new dynamic form — add fields and configure sections'
                : `${form.form_key} — ${form.fields.length} field(s)`}
            </p>
          </div>
        </div>

        {/* Center tabs */}
        <nav
          aria-label="Builder sections"
          className="order-3 flex w-full items-center gap-1 rounded-[3px] border border-edge bg-surface-2 p-1 md:order-none md:mx-auto md:w-auto md:shrink-0"
        >
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={TAB_BUTTON(activeTab === tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2.5 md:flex-1 md:justify-end md:mr-5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPreviewOpen(true)}
            className="text-xs"
            title="Preview form as applicant"
          >
            <Eye className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Preview</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={handlePublish}
            loading={publishing}
            disabled={loading}
            className="text-xs"
            title={
              form.status === 'ACTIVE'
                ? 'Stop accepting responses'
                : 'Publish this form and start accepting responses'
            }
          >
            {form.status === 'ACTIVE' ? (
              <EyeOff className="size-3.5" aria-hidden="true" />
            ) : (
              <Rocket className="size-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {form.status === 'ACTIVE' ? 'Unpublish' : 'Publish'}
            </span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleSave}
            loading={saving}
            disabled={loading}
            className="text-xs bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30"
          >
            <Save className="size-3.5" aria-hidden="true" />
            <span>{isCreate ? 'Create form' : 'Save form'}</span>
          </Button>
        </div>
      </header>

      {/* Load failure */}
      {loadError && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <span className="grid size-12 place-items-center rounded-full border border-danger/40 bg-danger/15 text-danger">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-ink">This form could not be loaded</p>
          <p className="max-w-sm text-xs text-subtle">{loadError}</p>
          <Button variant="secondary" size="sm" onClick={() => navigate('/administration/forms')}>
            Back to Form Management
          </Button>
        </div>
      )}

      {/* Save failure */}
      {!loadError && saveError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 border-b border-danger/40 bg-danger/10 px-4 py-2.5 text-xs text-danger"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{saveError}</span>
          <button
            type="button"
            onClick={() => setSaveError(null)}
            className="text-subtle hover:text-ink"
            aria-label="Dismiss error"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Publish success */}
      {!loadError && publishNotice && (
        <div
          role="status"
          className="flex items-center gap-2.5 border-b border-brand-500/40 bg-brand-500/10 px-4 py-2.5 text-xs text-brand-300"
        >
          <Check className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{publishNotice}</span>
          <button
            type="button"
            onClick={() => setPublishNotice(null)}
            className="text-subtle hover:text-ink"
            aria-label="Dismiss notice"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {!loadError && loading && <Loader label="Loading form definition" />}

      {/* Workspace */}
      {!loadError && !loading && activeTab === 'fields' ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ComponentPalette onAddField={addField} compact />
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <ComponentPalette onAddField={addField} />

            {/* Canvas */}
            <main className="flex flex-1 items-start justify-center overflow-y-auto bg-deep/40 p-4 lg:p-6">
              <div className="w-full max-w-3xl space-y-4">
                {/* Step pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto rounded-[3px] border border-edge bg-surface-1 p-1.5">
                  {steps.map((stepName, idx) => {
                    const isCurrent = currentStep === idx
                    return (
                      <div
                        key={idx}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveStepIndex(idx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setActiveStepIndex(idx)
                        }}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={cn(
                          'group flex shrink-0 cursor-pointer items-center gap-2 rounded-[3px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all duration-base ease-standard',
                          isCurrent
                            ? 'bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30'
                            : 'text-subtle hover:bg-surface-hover hover:text-muted',
                        )}
                      >
                        <span>Step {idx + 1}</span>
                        {steps.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              requestDeleteStep(idx)
                            }}
                            className={cn(
                              'grid size-4.5 place-items-center rounded-[3px] transition-colors duration-base ease-standard',
                              isCurrent
                                ? 'text-white/70 hover:bg-brand-800 hover:text-white'
                                : 'text-faint hover:bg-surface-3 hover:text-danger',
                            )}
                            aria-label={`Delete Step ${idx + 1}`}
                            title={`Delete Step ${idx + 1}`}
                          >
                            <X className="size-3" />
                          </button>
                        )}
                      </div>
                    )
                  })}
                  <button
                    type="button"
                    onClick={addStep}
                    className="grid size-7 shrink-0 place-items-center rounded-[3px] border border-edge text-subtle transition-colors duration-base ease-standard hover:border-edge-strong hover:text-ink"
                    title="Add a new step"
                    aria-label="Add a new step"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>

                {/* Form title / description */}
                <div className="space-y-2 rounded-[3px] border border-edge bg-surface-1 p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <input
                      type="text"
                      value={form.form_name}
                      onChange={(e) => setForm({ ...form, form_name: e.target.value })}
                      className="w-full border-b border-transparent bg-transparent pb-0.5 font-display text-lg font-bold tracking-tight text-ink transition-colors duration-base ease-standard outline-none"
                      placeholder="Form Title"
                      aria-label="Form title"
                    />
                  </div>
                  <input
                    type="text"
                    value={form.form_description}
                    onChange={(e) => setForm({ ...form, form_description: e.target.value })}
                    className="w-full border-b border-transparent bg-transparent text-xs text-subtle transition-colors duration-base ease-standard outline-none"
                    placeholder="Add description and guidance for candidates..."
                    aria-label="Form description"
                  />
                </div>

                {/* Field list */}
                <div className="space-y-3">
                  {currentStepFields.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-[3px] border border-dashed border-edge bg-surface-1/40 p-10 text-center">
                      <p className="mb-1 text-xs font-semibold text-muted">
                        No fields in Step {currentStep + 1}
                      </p>
                      <p className="mb-3 max-w-xs text-[11px] text-subtle">
                        Click any component from the palette to add fields to this step.
                      </p>
                    </div>
                  ) : (
                    currentStepFields.map((field) => (
                      <CanvasFieldItem
                        key={field.id}
                        field={field}
                        isSelected={selectedFieldId === field.id}
                        isDragging={dragFieldId === field.id}
                        isDragOver={dragOverFieldId === field.id}
                        onSelect={handleSelectField}
                        onDelete={promptDeleteField}
                        onDragStartField={handleDragStart}
                        onDragOverField={handleDragOverField}
                        onDragLeaveField={handleDragLeaveField}
                        onDropField={handleDropField}
                        onDragEndField={handleDragEnd}
                      />
                    ))
                  )}

                  {/* Drop-zone hint */}
                  <button
                    type="button"
                    onClick={() => {
                      const first = PALETTE_FIRST_ITEM
                      addField(first.type, first.label)
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-[3px] border-2 border-dashed border-brand-500/40 bg-brand-500/5 p-4 text-xs font-medium text-brand-400 transition-colors duration-base ease-standard hover:border-brand-500/70 hover:bg-brand-500/10"
                  >
                    <span className="grid size-5 place-items-center rounded-full bg-brand-500/20">
                      <Plus className="size-3" aria-hidden="true" />
                    </span>
                    Drop here to add a field or choose from the component palette
                  </button>
                </div>
              </div>
            </main>

            {/* Mobile inspector backdrop */}
            {!isDesktop && selectedField && (
              <button
                type="button"
                aria-label="Close inspector"
                onClick={() => setSelectedFieldId(null)}
                className="fixed inset-0 z-40 animate-fade-in bg-canvas/70"
              />
            )}

            <FieldInspector
              field={selectedField}
              onUpdateField={updateField}
              onClose={() => setSelectedFieldId(null)}
              onDelete={selectedField ? () => promptDeleteField(selectedField) : undefined}
              className={
                isDesktop
                  ? 'hidden lg:flex'
                  : selectedField
                    ? 'fixed inset-y-0 right-0 z-50 flex w-full max-w-sm shadow-lg sm:w-96 motion-safe:animate-sheet-in'
                    : 'hidden'
              }
            />
          </div>
        </div>
      ) : activeTab === 'workflow' ? (
        <div className="flex flex-1 items-start justify-center overflow-y-auto p-6">
          <div className="w-full max-w-4xl space-y-4 rounded-[3px] border border-edge bg-surface-1 p-6">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <FileCheck className="size-5 text-brand-400" aria-hidden="true" />
              Application Lifecycle & Review Pipeline
            </h2>
            <p className="rounded-[3px] border border-dashed border-edge p-4 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
              Workflow editor ships with the submission hub phase
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 items-start justify-center overflow-y-auto p-6">
          <div className="w-full max-w-4xl space-y-6 rounded-[3px] border border-edge bg-surface-1 p-6">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <Layers className="size-5 text-brand-400" aria-hidden="true" />
                Form Definition, Access & Permissions
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={FORM_LABEL} htmlFor="builder-form-key">
                  Form Key <span className="text-danger">*</span>
                </label>
                <input
                  id="builder-form-key"
                  type="text"
                  value={form.form_key}
                  onChange={(e) => setForm({ ...form, form_key: e.target.value })}
                  placeholder="workshop-2026"
                  className={FORM_INPUT}
                />
                <p className={FORM_HELPER}>
                  Stable public identifier (<code className="font-mono">adm_forms.form_key</code>).
                </p>
              </div>

              <div>
                <label className={FORM_LABEL} htmlFor="builder-form-type">
                  Form Type <span className="text-danger">*</span>
                </label>
                <input
                  id="builder-form-type"
                  type="text"
                  value={form.form_type}
                  onChange={(e) => setForm({ ...form, form_type: e.target.value })}
                  placeholder="Recruitment"
                  className={FORM_INPUT}
                />
              </div>

              <div>
                <label className={FORM_LABEL} htmlFor="builder-status">
                  Status
                </label>
                <select
                  id="builder-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className={cn(FORM_INPUT, 'appearance-none')}
                >
                  {FORM_STATUS_OPTIONS.map((option) => (
                    <option key={option} value={option} className="bg-surface-2 text-ink">
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={FORM_LABEL} htmlFor="builder-closing">
                  Application Deadline
                </label>
                <DateTimeInput
                  id="builder-closing"
                  value={form.closing_time}
                  onChange={(iso) => setForm({ ...form, closing_time: iso })}
                  inputClassName={FORM_INPUT}
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-edge-subtle pt-5">
              <Switch
                checked={Boolean(form.settings?.allow_multiple_submissions)}
                onChange={(checked) =>
                  setForm({
                    ...form,
                    settings: { ...form.settings, allow_multiple_submissions: checked },
                  })
                }
                label="Allow multiple submissions"
                description="Applicant may submit this form more than once"
              />
              <Switch
                checked={Boolean(form.settings?.require_auth)}
                onChange={(checked) =>
                  setForm({ ...form, settings: { ...form.settings, require_auth: checked } })
                }
                label="Require authentication"
                description="Only signed-in applicants may respond"
              />
            </div>

            <div>
              <label className={FORM_LABEL} htmlFor="builder-confirmation">
                Confirmation Message
              </label>
              <textarea
                id="builder-confirmation"
                rows={2}
                value={form.settings?.confirmation_message || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    settings: { ...form.settings, confirmation_message: e.target.value },
                  })
                }
                placeholder="Shown to the applicant after a successful submission"
                className={cn(FORM_INPUT, 'py-2')}
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete step confirmation */}
      <Modal
        isOpen={stepToDelete != null}
        onClose={() => setStepToDelete(null)}
        title="Delete Form Step"
      >
        <div className="space-y-4">
          {stepToDelete != null && (
            <div className="space-y-1.5 rounded-[3px] border border-edge bg-surface-2 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  Step {stepToDelete + 1} — {steps[stepToDelete]}
                </span>
                <span className="rounded-[3px] bg-surface-3 px-2 py-0.5 font-mono text-[10px] text-subtle">
                  {
                    fields.filter(
                      (f) => (f.step_index ?? 0) === stepToDelete && f.status === 'ACTIVE',
                    ).length
                  }{' '}
                  fields
                </span>
              </div>
            </div>
          )}

          <p className="text-xs text-subtle">
            Deleting this step will move its active fields to Step 1 so no responses are lost.
            This cannot be undone.
          </p>

          <div className="flex justify-end gap-2 border-t border-edge-subtle pt-3">
            <Button variant="secondary" size="sm" onClick={() => setStepToDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={confirmDeleteStep}>
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Delete Step</span>
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        isOpen={!!fieldToDelete}
        onClose={() => {
          if (!deleting) setFieldToDelete(null)
        }}
        title="Remove Form Element"
      >
        <div className="space-y-4">
          {fieldToDelete && (
            <div className="space-y-1.5 rounded-[3px] border border-edge bg-surface-2 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">{fieldToDelete.label}</span>
                <span className="rounded-[3px] bg-surface-3 px-2 py-0.5 font-mono text-[10px] text-subtle">
                  {fieldToDelete.field_type}
                </span>
              </div>
              <div className="font-mono text-[11px] text-subtle">
                field_key: <span className="text-brand-300">{fieldToDelete.field_key}</span>
              </div>
            </div>
          )}

          <p className="text-xs text-subtle">
            This field will be removed from Step {((fieldToDelete?.step_index ?? 0) + 1)}.
            Existing submissions will preserve their immutable answer snapshots.
          </p>

          <div className="flex justify-end gap-2 border-t border-edge-subtle pt-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setFieldToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={confirmDeleteField} loading={deleting}>
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>{deleting ? 'Removing...' : 'Delete Element'}</span>
            </Button>
          </div>
        </div>
      </Modal>

      {/* Live applicant preview */}
      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={`Live Applicant Preview — ${form.form_name || 'Untitled form'}`}
        size="lg"
      >
        <div className="space-y-8">
          {steps.map((stepName, idx) => {
            const stepFields = fields
              .filter((f) => (f.step_index ?? 0) === idx && f.status === 'ACTIVE')
              .sort((a, b) => a.sort_order - b.sort_order)
            if (stepFields.length === 0) return null
            return (
              <section key={idx} className={cn('border-b border-edge-subtle pb-8', idx === 0 ? 'pt-1' : '')}>
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-display text-xs font-bold text-white shadow-md shadow-brand-700/40">
                    {idx + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold text-ink">
                      Step {idx + 1} — {stepName}
                    </h3>
                    <p className="text-[11px] leading-none text-subtle">{stepFields.length} question{stepFields.length !== 1 ? 's' : ''}</p>
                  </div>
                </div>
                <div className="space-y-5">
                  {stepFields.map((field) => (
                    <div key={field.id}>
                      <label className="mb-1.5 block text-sm font-medium text-muted">
                        {field.label}
                        {field.required_flag && <span className="ml-1 text-danger">*</span>}
                      </label>
                      <StaticFieldControl field={field} />
                    </div>
                  ))}
                </div>
              </section>
            )
          })}
          <div className="space-y-3 pt-1">
            <Button variant="primary" size="lg" block disabled className="text-sm">
              Submit application
            </Button>
            <p className="text-center text-[11px] text-faint">
              This is a live preview of what applicants will see.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default FormBuilder
