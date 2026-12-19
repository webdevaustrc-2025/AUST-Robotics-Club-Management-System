import { Plus, Sliders, Trash2, X } from 'lucide-react'
import Button from '../../../../shared-features/frontend/components/Button.jsx'
import cn from '../../utils/cn.js'
import { isChoiceType } from './formDefinition.js'
import Switch from './Switch.jsx'

const LABEL = 'mb-1 block text-[11px] font-semibold text-muted'

const HELPER = 'mt-1 text-[10px] text-subtle'

const INPUT =
  'w-full rounded-[3px] border border-edge-strong bg-surface-2 px-2 text-xs text-ink placeholder:text-faint '

const ASIDE_BASE =
  'h-full w-80 shrink-0 flex-col overflow-hidden border-l border-edge-subtle bg-surface-1 xl:w-96'

/**
 * Right-hand properties panel shown when a canvas field is selected.
 * Every change is written straight back through `onUpdateField` (auto-save).
 * Display/positioning is controlled by the caller via `className`.
 */
function FieldInspector({ field, onUpdateField, onClose, onDelete, className = '' }) {
  if (!field) {
    return (
      <aside
        className={cn(ASIDE_BASE, 'items-center justify-center p-6 text-center', className)}
      >
        <Sliders className="mb-2 size-8 text-faint" aria-hidden="true" />
        <p className="text-xs font-medium text-muted">No Field Selected</p>
        <p className="mt-1 max-w-[200px] text-[11px] text-subtle">
          Click any field in the canvas to edit properties, validation rules, and choices.
        </p>
      </aside>
    )
  }

  const options = field.options || []
  const isFile = field.field_type === 'file'

  const handleAddOption = () => {
    const nextIdx = options.length + 1
    onUpdateField({
      options: [
        ...options,
        {
          id: `opt_${Math.random().toString(36).substring(2, 9)}`,
          field_id: field.id,
          value: `option_${nextIdx}`,
          label: `Option ${nextIdx}`,
          sort_order: nextIdx,
          is_active: true,
        },
      ],
    })
  }

  const handleUpdateOption = (index, changes) => {
    const next = [...options]
    next[index] = { ...next[index], ...changes }
    onUpdateField({ options: next })
  }

  const handleRemoveOption = (index) => {
    onUpdateField({ options: options.filter((_, i) => i !== index) })
  }

  const updateValidation = (key, value) => {
    onUpdateField({ validation_rule: { ...(field.validation_rule || {}), [key]: value } })
  }

  return (
    <aside className={cn(ASIDE_BASE, className)}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-edge-subtle p-4">
        <div>
          <h3 className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-muted">
            Field Properties
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid size-7 place-items-center rounded-[3px] text-subtle transition-colors duration-base ease-standard hover:bg-surface-hover hover:text-ink"
          aria-label="Close inspector"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs text-muted">
        <div className="space-y-3">
          <div>
            <label className={LABEL}>
              Field Label <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              value={field.label}
              onChange={(e) => onUpdateField({ label: e.target.value })}
              className="h-8 w-full rounded-[3px] border border-edge-strong bg-surface-2 px-2.5 text-xs text-ink placeholder:text-faint "
              placeholder="Question title"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-[11px] font-semibold text-muted">
                Field Key (DB Snapshot Slug)
              </label>
              <span className="font-mono text-[10px] text-faint">adm_form_fields</span>
            </div>
            <input
              type="text"
              value={field.field_key}
              onChange={(e) =>
                onUpdateField({
                  field_key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
                })
              }
              className="h-8 w-full rounded-[3px] border border-edge-strong bg-surface-2 px-2.5 font-mono text-xs text-brand-300 placeholder:text-faint"
              placeholder="e.g. applicant_phone"
            />
            <p className={HELPER}>
              Stored as an immutable snapshot on submissions to prevent schema breakages.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className={LABEL}>Placeholder</label>
            <input
              type="text"
              value={field.placeholder || ''}
              onChange={(e) => onUpdateField({ placeholder: e.target.value })}
              className="h-8 w-full rounded-[3px] border border-edge-strong bg-surface-2 px-2.5 text-xs text-ink placeholder:text-faint "
              placeholder="e.g. Enter full name..."
            />
          </div>

          <div>
            <label className={LABEL}>Help Text / Instructions</label>
            <textarea
              value={field.help_text || ''}
              onChange={(e) => onUpdateField({ help_text: e.target.value })}
              rows={2}
              className="w-full rounded-[3px] border border-edge-strong bg-surface-2 px-2.5 py-1.5 text-xs text-ink placeholder:text-faint "
              placeholder="Guidance shown below question"
            />
          </div>
        </div>

        <div className="border-t border-edge-subtle pt-2">
          <Switch
            checked={field.required_flag}
            onChange={(val) => onUpdateField({ required_flag: val })}
            label="Required Field"
            description="Applicant must provide an answer before advancing"
          />
        </div>

        <div className="space-y-2.5 border-t border-edge-subtle pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
              Validation Rules (JSONB)
            </span>
            <span className="font-mono text-[10px] text-faint">rules.jsonb</span>
          </div>

          {['text', 'textarea'].includes(field.field_type) && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] text-subtle">Min Characters</label>
                <input
                  type="number"
                  value={field.validation_rule?.min ?? ''}
                  onChange={(e) =>
                    updateValidation('min', e.target.value ? Number(e.target.value) : undefined)
                  }
                  className={cn(INPUT, 'h-7')}
                  placeholder="e.g. 2"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-subtle">Max Characters</label>
                <input
                  type="number"
                  value={field.validation_rule?.max ?? ''}
                  onChange={(e) =>
                    updateValidation('max', e.target.value ? Number(e.target.value) : undefined)
                  }
                  className={cn(INPUT, 'h-7')}
                  placeholder="e.g. 500"
                />
              </div>
            </div>
          )}

          {field.field_type === 'number' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] text-subtle">Min Value</label>
                <input
                  type="number"
                  value={field.validation_rule?.min ?? ''}
                  onChange={(e) =>
                    updateValidation('min', e.target.value ? Number(e.target.value) : undefined)
                  }
                  className={cn(INPUT, 'h-7')}
                  placeholder="0"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-subtle">Max Value</label>
                <input
                  type="number"
                  value={field.validation_rule?.max ?? ''}
                  onChange={(e) =>
                    updateValidation('max', e.target.value ? Number(e.target.value) : undefined)
                  }
                  className={cn(INPUT, 'h-7')}
                  placeholder="100"
                />
              </div>
            </div>
          )}

          {isFile && (
            <div className="space-y-2">
              <div>
                <label className="mb-0.5 block text-[10px] text-subtle">Max File Size (MB)</label>
                <input
                  type="number"
                  value={field.validation_rule?.max_file_size_mb ?? 10}
                  onChange={(e) => updateValidation('max_file_size_mb', Number(e.target.value))}
                  className={cn(INPUT, 'h-7')}
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-subtle">
                  Allowed File Types (comma separated)
                </label>
                <input
                  type="text"
                  value={field.validation_rule?.allowed_file_types?.join(', ') || '.pdf, .docx, .png'}
                  onChange={(e) =>
                    updateValidation(
                      'allowed_file_types',
                      e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    )
                  }
                  className={cn(INPUT, 'h-7')}
                  placeholder=".pdf, .docx, .jpg"
                />
              </div>
            </div>
          )}

          </div>

        {isChoiceType(field.field_type) && (
          <div className="space-y-2 border-t border-edge-subtle pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                Options ({options.length})
              </span>
              <button
                type="button"
                onClick={handleAddOption}
                className="flex items-center gap-1 text-[11px] font-medium text-brand-400 transition-colors duration-base ease-standard hover:text-brand-300"
              >
                <Plus className="size-3" />
                Add Option
              </button>
            </div>

            <div className="space-y-1.5">
              {options.map((opt, i) => (
                <div
                  key={opt.id || i}
                  className="flex items-center gap-1.5 rounded-[3px] border border-edge bg-surface-2 p-1.5"
                >
                  <input
                    type="text"
                    value={opt.label}
                    onChange={(e) =>
                      handleUpdateOption(i, {
                        label: e.target.value,
                        value: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
                      })
                    }
                    className="h-7 flex-1 rounded-[3px] border border-edge-strong bg-canvas px-2 text-xs text-muted placeholder:text-faint "
                    placeholder="Option label"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveOption(i)}
                    className="grid size-6 place-items-center rounded-[3px] text-subtle transition-colors duration-base ease-standard hover:bg-surface-hover hover:text-danger"
                    title="Remove option"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {onDelete && (
          <div className="border-t border-edge-subtle pt-4">
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={onDelete}
              block
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Delete Field from Form</span>
            </Button>
          </div>
        )}
      </div>
    </aside>
  )
}

export default FieldInspector