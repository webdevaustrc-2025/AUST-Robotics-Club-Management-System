import { useCallback, useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  ListPlus,
  Plus,
  Power,
  Trash2,
} from 'lucide-react'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import registrationFormService from '../services/registrationFormService.js'
import { FIELD_TYPE_META, isOptionFieldType } from '../utils/fieldTypes.js'
import FieldEditorModal from './FieldEditorModal.jsx'
import DynamicRegistrationForm from './DynamicRegistrationForm.jsx'

function RegistrationFormBuilder({ eventId, onFieldsChange }) {
  const [fields, setFields] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [mode, setMode] = useState('builder') // 'builder' | 'preview'
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingField, setEditingField] = useState(null)
  const [busyFieldId, setBusyFieldId] = useState(null)

  const loadForm = useCallback(async () => {
    try {
      const data = await registrationFormService.getForm(eventId)
      setFields(data.fields || [])
      onFieldsChange?.(data.fields || [])
      setError('')
    } catch (err) {
      setError(err.message || 'Failed to load registration form.')
    } finally {
      setLoading(false)
    }
  }, [eventId, onFieldsChange])

  useEffect(() => {
    let active = true
    async function init() {
      try {
        const data = await registrationFormService.getForm(eventId)
        if (!active) return
        setFields(data.fields || [])
        onFieldsChange?.(data.fields || [])
        setError('')
      } catch (err) {
        if (active) setError(err.message || 'Failed to load registration form.')
      } finally {
        if (active) setLoading(false)
      }
    }
    init()
    return () => {
      active = false
    }
  }, [eventId, onFieldsChange])

  const showToast = (type, message) => {
    setFeedback({ type, message })
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 4000)
  }

  const handleOpenCreate = () => {
    setEditingField(null)
    setEditorOpen(true)
  }

  const handleOpenEdit = (field) => {
    setEditingField(field)
    setEditorOpen(true)
  }

  const handleSaveField = async (payload) => {
    if (!editingField) {
      await registrationFormService.createField(eventId, payload)
      showToast('success', `Field "${payload.label}" created.`)
    } else {
      const fieldId = editingField.field_id
      await registrationFormService.updateField(eventId, fieldId, {
        label: payload.label,
        field_key: payload.field_key,
        field_type: payload.field_type,
        required: payload.required,
        visibility: payload.visibility,
        status: payload.status,
        validation_rule: payload.validation_rule,
        sort_order: editingField.sort_order,
      })

      // Sync options for option-based fields
      if (isOptionFieldType(payload.field_type)) {
        const existingOpts = new Map((editingField.options || []).map((o) => [o.option_id, o]))
        for (const opt of payload.options) {
          if (opt.option_id && existingOpts.has(opt.option_id)) {
            await registrationFormService.updateOption(eventId, fieldId, opt.option_id, opt)
          } else {
            await registrationFormService.addOption(eventId, fieldId, opt)
          }
        }
      }
      showToast('success', `Field "${payload.label}" updated.`)
    }
    await loadForm()
  }

  const handleToggleStatus = async (field) => {
    const nextStatus = field.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    setBusyFieldId(field.field_id)
    try {
      await registrationFormService.setFieldStatus(eventId, field.field_id, nextStatus)
      showToast(
        'success',
        `"${field.label}" is now ${nextStatus === 'ACTIVE' ? 'active' : 'inactive'}.`,
      )
      await loadForm()
    } catch (err) {
      showToast('danger', err.message || 'Unable to update field status.')
    } finally {
      setBusyFieldId(null)
    }
  }

  const handleDeleteField = async (field) => {
    if ((field.answer_count || 0) > 0) {
      showToast(
        'danger',
        `Cannot delete "${field.label}" because ${field.answer_count} answer(s) exist. Deactivate it instead.`,
      )
      return
    }
    const confirmed = window.confirm(
      `Permanently delete "${field.label}"? This field has no submitted answers.`,
    )
    if (!confirmed) return

    setBusyFieldId(field.field_id)
    try {
      await registrationFormService.deleteField(eventId, field.field_id)
      showToast('success', `Field "${field.label}" deleted.`)
      await loadForm()
    } catch (err) {
      showToast('danger', err.message || 'Unable to delete field.')
    } finally {
      setBusyFieldId(null)
    }
  }

  const handleMoveField = async (index, delta) => {
    const target = index + delta
    if (target < 0 || target >= fields.length) return

    const reordered = [...fields]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(target, 0, moved)

    const optimistic = reordered.map((f, idx) => ({ ...f, sort_order: idx }))
    setFields(optimistic)

    try {
      const items = optimistic.map((f) => ({ field_id: f.field_id, sort_order: f.sort_order }))
      const res = await registrationFormService.reorderFields(eventId, items)
      setFields(res.fields || optimistic)
      onFieldsChange?.(res.fields || optimistic)
    } catch (err) {
      showToast('danger', err.message || 'Unable to reorder fields.')
      await loadForm()
    }
  }

  if (loading) {
    return <Loader label="Loading registration form builder" />
  }

  const activeCount = fields.filter((f) => f.status === 'ACTIVE').length
  const requiredCount = fields.filter((f) => f.status === 'ACTIVE' && f.required).length

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 rounded-lg border border-edge bg-surface-1 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-sm border border-edge bg-surface-2 p-1">
            <button
              type="button"
              onClick={() => setMode('builder')}
              className={`rounded-sm px-3 py-1.5 text-xs font-medium transition duration-fast ease-standard ${
                mode === 'builder'
                  ? 'bg-brand-500/20 text-brand-300'
                  : 'text-subtle hover:text-ink'
              }`}
            >
              Builder ({fields.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium transition duration-fast ease-standard ${
                mode === 'preview'
                  ? 'bg-brand-500/20 text-brand-300'
                  : 'text-subtle hover:text-ink'
              }`}
            >
              <Eye size={13} /> Preview
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs text-subtle">
            <span>{activeCount} active</span>
            <span aria-hidden="true">•</span>
            <span>{requiredCount} required</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" to={`/events/${eventId}/register`}>
            <ExternalLink size={14} /> Open Public Form
          </Button>
          <Button size="sm" onClick={handleOpenCreate}>
            <Plus size={15} /> Add Field
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-sm ${
            feedback.type === 'danger'
              ? 'border-danger/35 bg-danger/10 text-danger'
              : 'border-brand-500/35 bg-brand-500/10 text-brand-300'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {mode === 'preview' ? (
        <div className="rounded-lg border border-edge bg-deep p-5 sm:p-6">
          <DynamicRegistrationForm fields={fields} previewMode />
        </div>
      ) : fields.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-14 text-center">
          <div className="mb-3 grid size-12 place-items-center rounded-md border border-edge bg-surface-2 text-brand-400">
            <ListPlus size={22} />
          </div>
          <h3 className="font-display text-lg font-semibold text-ink">
            No registration fields yet
          </h3>
          <p className="mt-1 max-w-md text-sm text-subtle">
            Configure custom questions for this event without changing the database schema. Supports
            text, number, date, dropdown, radio, checkbox, multi-select, and validation rules.
          </p>
          <Button className="mt-5" onClick={handleOpenCreate}>
            <Plus size={16} /> Add First Field
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {fields.map((field, index) => {
            const meta = FIELD_TYPE_META[field.field_type] || FIELD_TYPE_META.TEXT
            const Icon = meta.icon
            const isInactive = field.status !== 'ACTIVE'
            const isBusy = busyFieldId === field.field_id
            const activeOptions = (field.options || []).filter((o) => o.active)

            return (
              <div
                key={field.field_id}
                className={`rounded-lg border p-4 transition duration-fast ease-standard ${
                  isInactive
                    ? 'border-edge-subtle bg-surface-1/50 opacity-75'
                    : 'border-edge bg-surface-1 hover:border-edge-strong'
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    {/* Ordering Controls */}
                    <div className="flex flex-col items-center gap-0.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleMoveField(index, -1)}
                        disabled={index === 0 || isBusy}
                        aria-label={`Move ${field.label} up`}
                        className="grid size-6 place-items-center rounded-sm text-subtle transition duration-fast ease-standard hover:bg-surface-hover hover:text-ink disabled:opacity-25"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <span className="font-mono text-[10px] text-subtle">{index + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleMoveField(index, 1)}
                        disabled={index === fields.length - 1 || isBusy}
                        aria-label={`Move ${field.label} down`}
                        className="grid size-6 place-items-center rounded-sm text-subtle transition duration-fast ease-standard hover:bg-surface-hover hover:text-ink disabled:opacity-25"
                      >
                        <ArrowDown size={13} />
                      </button>
                    </div>

                    <div className="grid size-9 shrink-0 place-items-center rounded-sm border border-edge bg-surface-2 text-brand-400">
                      <Icon size={16} />
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-medium text-ink">
                          {field.label}
                          {field.required && <span className="ml-1 text-danger">*</span>}
                        </h4>
                        <Badge variant={isInactive ? 'neutral' : 'success'} dot={!isInactive}>
                          {field.status}
                        </Badge>
                        {field.visibility === 'HIDDEN' && (
                          <Badge variant="warning">
                            <EyeOff size={11} /> Hidden
                          </Badge>
                        )}
                        {(field.answer_count || 0) > 0 && (
                          <Badge variant="info">
                            {field.answer_count} answer{field.answer_count === 1 ? '' : 's'}
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
                        <span>{meta.label}</span>
                        <span aria-hidden="true">•</span>
                        <code className="font-mono text-[11px] text-muted">{field.field_key}</code>
                        {field.required && (
                          <>
                            <span aria-hidden="true">•</span>
                            <span>Required</span>
                          </>
                        )}
                      </div>

                      {isOptionFieldType(field.field_type) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {activeOptions.slice(0, 6).map((opt) => (
                            <span
                              key={opt.option_id}
                              className="rounded-full border border-edge-subtle bg-surface-2 px-2.5 py-0.5 text-[11px] text-muted"
                            >
                              {opt.option_label}
                            </span>
                          ))}
                          {activeOptions.length > 6 && (
                            <span className="text-[11px] text-subtle">
                              +{activeOptions.length - 6} more
                            </span>
                          )}
                          {(field.options || []).length > activeOptions.length && (
                            <span className="text-[11px] text-faint">
                              ({(field.options || []).length - activeOptions.length} inactive)
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleOpenEdit(field)}
                    >
                      <Edit3 size={13} /> Edit
                    </Button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleStatus(field)}
                      title={isInactive ? 'Activate field' : 'Deactivate field'}
                      aria-label={isInactive ? `Activate ${field.label}` : `Deactivate ${field.label}`}
                      className="grid size-9 place-items-center rounded-sm border border-edge bg-surface-2 text-muted transition duration-fast ease-standard hover:border-edge-strong hover:text-ink disabled:opacity-40"
                    >
                      <Power size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || (field.answer_count || 0) > 0}
                      onClick={() => handleDeleteField(field)}
                      title={
                        (field.answer_count || 0) > 0
                          ? 'Cannot delete field with submitted answers — deactivate instead'
                          : 'Delete unused field'
                      }
                      aria-label={`Delete ${field.label}`}
                      className="grid size-9 place-items-center rounded-sm border border-edge bg-surface-2 text-subtle transition duration-fast ease-standard hover:border-danger/50 hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editorOpen && (
        <FieldEditorModal
          key={editingField ? editingField.field_id : 'new-field'}
          isOpen={editorOpen}
          field={editingField}
          onClose={() => setEditorOpen(false)}
          onSave={handleSaveField}
        />
      )}
    </div>
  )
}

export default RegistrationFormBuilder
