import { memo } from 'react'
import {
  Calendar,
  Check,
  ChevronDown as CaretDown,
  GripVertical,
  Trash2,
  Upload,
} from 'lucide-react'
import cn from '../../utils/cn.js'

const PREVIEW_INPUT =
  'flex h-9 w-full items-center rounded-[3px] border border-edge-strong bg-surface-2 px-3 text-xs text-faint'

/**
 * One field card rendered on the builder canvas. Non-interactive — a visual
 * representation of the field type so admins see what applicants will get.
 *
 * Memoised so editing one field does not re-render every other card.
 */
function CanvasFieldItem({
  field,
  isSelected,
  isDragging,
  isDragOver,
  onSelect,
  onDelete,
  onDragStartField,
  onDragOverField,
  onDragLeaveField,
  onDropField,
  onDragEndField,
}) {
  const options = field.options || []
  // Handlers are stable references owned by the parent, so each card calls
  // them with its own id. This keeps the memo comparison shallow.
  const handleSelect = () => onSelect(field.id)
  const handleDragStart = (e) => onDragStartField(field.id, e)
  const handleDragOver = () => onDragOverField(field.id)
  const handleDragLeave = () => onDragLeaveField(field.id)
  const handleDrop = () => onDropField(field.id)

  const renderTypePreview = (type) => {
    switch (type) {
      case 'text':
        return (
          <div className={PREVIEW_INPUT}>{field.placeholder || 'Text placeholder...'}</div>
        )
      case 'textarea':
        return (
          <div className="min-h-[72px] w-full rounded-[3px] border border-edge-strong bg-surface-2 p-3 text-xs text-faint">
            {field.placeholder || 'Multiline text response...'}
          </div>
        )
      case 'number':
        return (
          <div className={cn(PREVIEW_INPUT, 'justify-between')}>
            <span>{field.placeholder || '0'}</span>
            <span className="font-mono text-[10px] text-faint">123</span>
          </div>
        )
      case 'date':
        return (
          <div className={cn(PREVIEW_INPUT, 'justify-between')}>
            <span>{field.placeholder || 'YYYY-MM-DD'}</span>
            <Calendar className="size-3.5 text-subtle" aria-hidden="true" />
          </div>
        )
      case 'select':
        return (
          <div className={cn(PREVIEW_INPUT, 'justify-between text-muted')}>
            <span>{field.placeholder || 'Select an option...'}</span>
            <CaretDown className="size-3.5 text-subtle" aria-hidden="true" />
          </div>
        )
      case 'checkbox':
        return (
          <div className="flex items-center gap-2.5 pt-1 text-xs text-muted">
            <div className="flex size-4 items-center justify-center rounded-[3px] border border-subtle bg-surface-2">
              <Check className="size-3 text-transparent" aria-hidden="true" />
            </div>
            <span>{field.placeholder || 'I confirm and agree to this condition'}</span>
          </div>
        )
      case 'multi-select':
        return (
          <div className="space-y-1.5 pt-1">
            <div className="flex flex-wrap gap-1.5">
              {options.slice(0, 3).map((opt) => (
                <span
                  key={opt.id}
                  className="inline-flex items-center gap-1 rounded-[3px] border border-brand-500/40 bg-brand-500/10 px-2.5 py-1 text-xs text-brand-300"
                >
                  <Check className="size-3" aria-hidden="true" />
                  {opt.label}
                </span>
              ))}
              {options.length > 3 && (
                <span className="px-2 py-0.5 text-xs text-subtle">
                  +{options.length - 3} more options
                </span>
              )}
            </div>
          </div>
        )
      case 'file':
        return (
          <div className="flex flex-col items-center justify-center rounded-[3px] border border-dashed border-edge-strong bg-surface-2/40 p-4 text-center">
            <Upload className="mb-1.5 size-5 text-brand-400" aria-hidden="true" />
            <p className="text-xs font-medium text-muted">
              {field.placeholder || 'Drag and drop file here, or browse from computer'}
            </p>
            <p className="mt-1 text-[10px] text-subtle">
              Supports{' '}
              {field.validation_rule?.allowed_file_types?.join(', ') || 'PDF, DOCX, PNG'} (Max{' '}
              {field.validation_rule?.max_file_size_mb || 10}MB)
            </p>
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div
      onClick={handleSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleSelect()
      }}
      onDragOver={(e) => {
        e.preventDefault()
        handleDragOver()
      }}
      onDrop={(e) => {
        e.preventDefault()
        handleDrop()
      }}
      onDragLeave={handleDragLeave}
      onDragEnd={() => onDragEndField?.()}
      className={cn(
        'group relative cursor-pointer rounded-[3px] border p-4 transition-all duration-base ease-standard',
        isDragging && 'opacity-50',
        isDragOver
          ? 'border-brand-500/70 bg-brand-500/5'
          : isSelected
            ? 'border-l-2 border-l-brand-500 border-edge bg-surface-2 hover:bg-surface-hover shadow-glow'
            : 'border-edge bg-canvas hover:border-edge-strong hover:bg-surface-1',
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex flex-col items-center gap-1.5 pt-0.5">
          <div
            draggable
            onDragStart={handleDragStart}
            className="cursor-grab text-faint transition-colors duration-base ease-standard hover:text-ink active:cursor-grabbing"
            title="Drag to reorder"
          >
            <GripVertical className="size-4" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onDelete(field)
            }}
            className="grid size-6 place-items-center rounded-[3px] text-danger transition-colors duration-base ease-standard hover:bg-danger/15 hover:text-danger"
            title="Delete Field"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-ink">
            <span>{field.label || 'Untitled Question'}</span>
            {field.required_flag && <span className="font-bold text-danger">*</span>}
          </div>

          {field.help_text && <p className="mb-2 text-[11px] text-subtle">{field.help_text}</p>}

          <div className="pointer-events-none mt-1 opacity-90">{renderTypePreview(field.field_type)}</div>
        </div>
      </div>
    </div>
  )
}

export default memo(CanvasFieldItem)