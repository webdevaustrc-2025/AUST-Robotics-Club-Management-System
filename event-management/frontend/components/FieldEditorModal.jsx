import { useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import { FIELD_TYPE_OPTIONS, isOptionFieldType, slugifyFieldKey } from '../utils/fieldTypes.js'

const INPUT_CLASS =
  'w-full rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-faint transition duration-fast ease-standard focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/70 disabled:cursor-not-allowed disabled:opacity-50'

function buildInitialState(field) {
  if (!field) {
    return {
      label: '',
      field_key: '',
      field_type: 'TEXT',
      required: false,
      visibility: 'VISIBLE',
      status: 'ACTIVE',
      validation_rule: {
        placeholder: '',
        helpText: '',
        minLength: '',
        maxLength: '',
        pattern: '',
        patternMessage: '',
        min: '',
        max: '',
        integerOnly: false,
        minDate: '',
        maxDate: '',
        minSelections: '',
        maxSelections: '',
      },
      options: [
        { option_label: 'Option 1', option_value: 'option_1', active: true },
        { option_label: 'Option 2', option_value: 'option_2', active: true },
      ],
    }
  }

  const rule = field.validation_rule || {}
  return {
    label: field.label || '',
    field_key: field.field_key || '',
    field_type: field.field_type || 'TEXT',
    required: Boolean(field.required),
    visibility: field.visibility || 'VISIBLE',
    status: field.status || 'ACTIVE',
    validation_rule: {
      placeholder: rule.placeholder ?? '',
      helpText: rule.helpText ?? '',
      minLength: rule.minLength ?? '',
      maxLength: rule.maxLength ?? '',
      pattern: rule.pattern ?? '',
      patternMessage: rule.patternMessage ?? '',
      min: rule.min ?? '',
      max: rule.max ?? '',
      integerOnly: Boolean(rule.integerOnly),
      minDate: rule.minDate ?? '',
      maxDate: rule.maxDate ?? '',
      minSelections: rule.minSelections ?? '',
      maxSelections: rule.maxSelections ?? '',
    },
    options: (field.options || []).map((o) => ({
      option_id: o.option_id,
      option_label: o.option_label,
      option_value: o.option_value,
      active: Boolean(o.active),
      sort_order: o.sort_order,
    })),
  }
}

function FieldEditorModal({ isOpen, field, onClose, onSave }) {
  const isEditing = Boolean(field)
  const hasAnswers = isEditing && (field.answer_count || 0) > 0

  const [form, setForm] = useState(() => buildInitialState(field))
  const [keyTouched, setKeyTouched] = useState(isEditing)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const showOptions = isOptionFieldType(form.field_type)

  const handleLabelChange = (value) => {
    setForm((prev) => ({
      ...prev,
      label: value,
      field_key: !keyTouched && !hasAnswers ? slugifyFieldKey(value) : prev.field_key,
    }))
  }

  const updateRule = (key, value) => {
    setForm((prev) => ({
      ...prev,
      validation_rule: { ...prev.validation_rule, [key]: value },
    }))
  }

  const addOptionRow = () => {
    setForm((prev) => {
      const idx = prev.options.length + 1
      return {
        ...prev,
        options: [
          ...prev.options,
          { option_label: '', option_value: `option_${idx}`, active: true },
        ],
      }
    })
  }

  const updateOptionRow = (index, key, value) => {
    setForm((prev) => {
      const next = [...prev.options]
      const current = { ...next[index], [key]: value }
      if (key === 'option_label' && !current.option_id && !current._valTouched) {
        current.option_value = slugifyFieldKey(value)
      }
      if (key === 'option_value') {
        current._valTouched = true
      }
      next[index] = current
      return { ...prev, options: next }
    })
  }

  const moveOptionRow = (index, delta) => {
    setForm((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.options.length) return prev
      const next = [...prev.options]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return { ...prev, options: next }
    })
  }

  const removeOptionRow = (index) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.filter((_, idx) => idx !== index),
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.label.trim()) {
      setError('Field label is required.')
      return
    }
    if (!form.field_key.trim()) {
      setError('Field key is required.')
      return
    }

    if (showOptions) {
      const cleanOpts = form.options.filter((o) => o.option_label.trim())
      if (cleanOpts.length === 0) {
        setError('Please add at least one option for this field type.')
        return
      }
      const seen = new Set()
      for (const opt of cleanOpts) {
        const val = opt.option_value.trim() || slugifyFieldKey(opt.option_label)
        if (!val) {
          setError(`Option value is required for "${opt.option_label}".`)
          return
        }
        if (seen.has(val)) {
          setError(`Duplicate option value "${val}". Each option needs a unique value.`)
          return
        }
        seen.add(val)
      }
    }

    const r = form.validation_rule
    const cleanedRule = {}
    if (r.placeholder.trim()) cleanedRule.placeholder = r.placeholder.trim()
    if (r.helpText.trim()) cleanedRule.helpText = r.helpText.trim()

    if (['TEXT', 'TEXTAREA', 'PHONE'].includes(form.field_type)) {
      if (r.minLength !== '') cleanedRule.minLength = Number(r.minLength)
      if (r.maxLength !== '') cleanedRule.maxLength = Number(r.maxLength)
      if (r.pattern.trim()) cleanedRule.pattern = r.pattern.trim()
      if (r.patternMessage.trim()) cleanedRule.patternMessage = r.patternMessage.trim()
    } else if (form.field_type === 'NUMBER') {
      if (r.min !== '') cleanedRule.min = Number(r.min)
      if (r.max !== '') cleanedRule.max = Number(r.max)
      if (r.integerOnly) cleanedRule.integerOnly = true
    } else if (form.field_type === 'DATE') {
      if (r.minDate) cleanedRule.minDate = r.minDate
      if (r.maxDate) cleanedRule.maxDate = r.maxDate
    } else if (form.field_type === 'MULTI_SELECT') {
      if (r.minSelections !== '') cleanedRule.minSelections = Number(r.minSelections)
      if (r.maxSelections !== '') cleanedRule.maxSelections = Number(r.maxSelections)
    }

    const payload = {
      label: form.label.trim(),
      field_key: form.field_key.trim().toLowerCase(),
      field_type: form.field_type,
      required: form.required,
      visibility: form.visibility,
      status: form.status,
      validation_rule: Object.keys(cleanedRule).length > 0 ? cleanedRule : null,
      options: showOptions
        ? form.options
            .filter((o) => o.option_label.trim())
            .map((o, idx) => ({
              option_id: o.option_id,
              option_label: o.option_label.trim(),
              option_value: (o.option_value.trim() || slugifyFieldKey(o.option_label)).slice(0, 255),
              active: Boolean(o.active),
              sort_order: idx,
            }))
        : [],
    }

    setSaving(true)
    try {
      await onSave(payload)
      onClose()
    } catch (err) {
      setError(err.message || 'Unable to save field.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      title={isEditing ? 'Edit Registration Field' : 'Add Registration Field'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-5 overflow-y-auto pr-1">
        {hasAnswers && (
          <div className="flex items-start gap-2.5 rounded-sm border border-warning/35 bg-warning/10 p-3 text-xs text-warning">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <p>
              <strong>{field.answer_count} answer(s)</strong> already use this field. Field key and
              type are locked to preserve historical snapshots; label updates will not overwrite
              previous snapshots.
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-sm border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="field-editor-label" className="mb-1 block text-xs font-medium text-muted">
              Question Label <span className="text-danger">*</span>
            </label>
            <input
              id="field-editor-label"
              type="text"
              value={form.label}
              onChange={(e) => handleLabelChange(e.target.value)}
              placeholder="e.g., University / Institution Name"
              className={INPUT_CLASS}
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="field-editor-key" className="mb-1 block text-xs font-medium text-muted">
              Field Key <span className="text-danger">*</span>
            </label>
            <input
              id="field-editor-key"
              type="text"
              value={form.field_key}
              disabled={hasAnswers}
              onChange={(e) => {
                setKeyTouched(true)
                setForm((prev) => ({ ...prev, field_key: e.target.value }))
              }}
              placeholder="e.g., institution_name"
              className={`${INPUT_CLASS} font-mono text-xs`}
            />
          </div>

          <div>
            <label htmlFor="field-editor-type" className="mb-1 block text-xs font-medium text-muted">
              Field Type <span className="text-danger">*</span>
            </label>
            <select
              id="field-editor-type"
              value={form.field_type}
              disabled={hasAnswers}
              onChange={(e) => setForm((prev) => ({ ...prev, field_type: e.target.value }))}
              className={INPUT_CLASS}
            >
              {FIELD_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="field-editor-visibility" className="mb-1 block text-xs font-medium text-muted">
              Visibility
            </label>
            <select
              id="field-editor-visibility"
              value={form.visibility}
              onChange={(e) => setForm((prev) => ({ ...prev, visibility: e.target.value }))}
              className={INPUT_CLASS}
            >
              <option value="VISIBLE">Visible to participants</option>
              <option value="HIDDEN">Hidden (admin only)</option>
            </select>
          </div>

          <div>
            <label htmlFor="field-editor-status" className="mb-1 block text-xs font-medium text-muted">
              Status
            </label>
            <select
              id="field-editor-status"
              value={form.status}
              onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
              className={INPUT_CLASS}
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-sm border border-edge-subtle bg-surface-1 px-3 py-2.5 text-sm text-ink">
          <input
            type="checkbox"
            checked={form.required}
            onChange={(e) => setForm((prev) => ({ ...prev, required: e.target.checked }))}
            className="size-4 accent-brand-500"
          />
          <span>Required field</span>
          <span className="ml-auto text-xs text-subtle">Participants must answer</span>
        </label>

        {/* Option editor for SELECT / RADIO / MULTI_SELECT */}
        {showOptions && (
          <div className="space-y-3 rounded-md border border-edge bg-surface-1/70 p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium text-ink">Selectable Options</h3>
                <p className="text-xs text-subtle">
                  Stored in <code className="font-mono">evt_registration_field_options</code>.
                </p>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={addOptionRow}>
                <Plus size={14} /> Add Option
              </Button>
            </div>

            <div className="space-y-2">
              {form.options.map((opt, index) => (
                <div
                  key={opt.option_id ?? `new-${index}`}
                  className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded-sm border border-edge-subtle bg-surface-2 p-2"
                >
                  <input
                    type="text"
                    value={opt.option_label}
                    onChange={(e) => updateOptionRow(index, 'option_label', e.target.value)}
                    placeholder="Option label"
                    aria-label={`Option ${index + 1} label`}
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={opt.option_value}
                    onChange={(e) => updateOptionRow(index, 'option_value', e.target.value)}
                    placeholder="option_value"
                    aria-label={`Option ${index + 1} value`}
                    className={`${INPUT_CLASS} font-mono text-xs`}
                  />
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateOptionRow(index, 'active', !opt.active)}
                      title={opt.active ? 'Click to deactivate' : 'Click to activate'}
                      className="rounded-sm px-1.5 py-1 text-[10px] font-mono uppercase tracking-wider transition duration-fast ease-standard hover:bg-surface-hover"
                    >
                      <Badge variant={opt.active ? 'success' : 'neutral'}>
                        {opt.active ? 'On' : 'Off'}
                      </Badge>
                    </button>
                    <button
                      type="button"
                      onClick={() => moveOptionRow(index, -1)}
                      disabled={index === 0}
                      aria-label="Move option up"
                      className="grid size-7 place-items-center rounded-sm text-subtle hover:bg-surface-hover hover:text-ink disabled:opacity-30"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveOptionRow(index, 1)}
                      disabled={index === form.options.length - 1}
                      aria-label="Move option down"
                      className="grid size-7 place-items-center rounded-sm text-subtle hover:bg-surface-hover hover:text-ink disabled:opacity-30"
                    >
                      <ArrowDown size={13} />
                    </button>
                    {!opt.option_id && (
                      <button
                        type="button"
                        onClick={() => removeOptionRow(index)}
                        aria-label="Remove option"
                        className="grid size-7 place-items-center rounded-sm text-subtle hover:bg-danger/15 hover:text-danger"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Validation Settings */}
        <div className="space-y-3 rounded-md border border-edge bg-surface-1/70 p-4">
          <h3 className="text-sm font-medium text-ink">Validation &amp; Helper Settings</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {form.field_type !== 'CHECKBOX' && form.field_type !== 'RADIO' && form.field_type !== 'MULTI_SELECT' && (
              <div>
                <label className="mb-1 block text-xs text-subtle">Placeholder</label>
                <input
                  type="text"
                  value={form.validation_rule.placeholder}
                  onChange={(e) => updateRule('placeholder', e.target.value)}
                  placeholder="Optional hint inside input"
                  className={INPUT_CLASS}
                />
              </div>
            )}
            <div className={form.field_type === 'CHECKBOX' || form.field_type === 'RADIO' || form.field_type === 'MULTI_SELECT' ? 'sm:col-span-2' : ''}>
              <label className="mb-1 block text-xs text-subtle">Help Text</label>
              <input
                type="text"
                value={form.validation_rule.helpText}
                onChange={(e) => updateRule('helpText', e.target.value)}
                placeholder="Shown beneath the field"
                className={INPUT_CLASS}
              />
            </div>

            {['TEXT', 'TEXTAREA', 'PHONE'].includes(form.field_type) && (
              <>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Min Length</label>
                  <input
                    type="number"
                    min="0"
                    value={form.validation_rule.minLength}
                    onChange={(e) => updateRule('minLength', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Max Length</label>
                  <input
                    type="number"
                    min="1"
                    value={form.validation_rule.maxLength}
                    onChange={(e) => updateRule('maxLength', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Regex Pattern</label>
                  <input
                    type="text"
                    value={form.validation_rule.pattern}
                    onChange={(e) => updateRule('pattern', e.target.value)}
                    placeholder="e.g., ^[0-9]{9}$"
                    className={`${INPUT_CLASS} font-mono text-xs`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Pattern Error Message</label>
                  <input
                    type="text"
                    value={form.validation_rule.patternMessage}
                    onChange={(e) => updateRule('patternMessage', e.target.value)}
                    placeholder="Custom validation message"
                    className={INPUT_CLASS}
                  />
                </div>
              </>
            )}

            {form.field_type === 'NUMBER' && (
              <>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Minimum Value</label>
                  <input
                    type="number"
                    step="any"
                    value={form.validation_rule.min}
                    onChange={(e) => updateRule('min', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Maximum Value</label>
                  <input
                    type="number"
                    step="any"
                    value={form.validation_rule.max}
                    onChange={(e) => updateRule('max', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={form.validation_rule.integerOnly}
                    onChange={(e) => updateRule('integerOnly', e.target.checked)}
                    className="size-4 accent-brand-500"
                  />
                  Allow whole numbers (integers) only
                </label>
              </>
            )}

            {form.field_type === 'DATE' && (
              <>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Earliest Date</label>
                  <input
                    type="date"
                    value={form.validation_rule.minDate}
                    onChange={(e) => updateRule('minDate', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Latest Date</label>
                  <input
                    type="date"
                    value={form.validation_rule.maxDate}
                    onChange={(e) => updateRule('maxDate', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </>
            )}

            {form.field_type === 'MULTI_SELECT' && (
              <>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Min Selections</label>
                  <input
                    type="number"
                    min="0"
                    value={form.validation_rule.minSelections}
                    onChange={(e) => updateRule('minSelections', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-subtle">Max Selections</label>
                  <input
                    type="number"
                    min="1"
                    value={form.validation_rule.maxSelections}
                    onChange={(e) => updateRule('maxSelections', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-edge-subtle pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEditing ? 'Save Changes' : 'Create Field'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default FieldEditorModal
