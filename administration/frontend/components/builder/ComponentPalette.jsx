import { memo } from 'react'
import {
  AlignLeft,
  Calendar,
  CheckSquare,
  ChevronDownSquare,
  Clock,
  Hash,
  Image as ImageIcon,
  ListFilter,
  Paperclip,
  Type,
} from 'lucide-react'

const PALETTE_ITEMS = [
  // Text
  { type: 'text', label: 'Single line', icon: Type, category: 'Text', description: 'Single line text input' },
  { type: 'textarea', label: 'Multiline', icon: AlignLeft, category: 'Text', description: 'Large text area' },
  { type: 'number', label: 'Number', icon: Hash, category: 'Text', description: 'Numeric values' },

  // Date
  { type: 'date', label: 'Date', icon: Calendar, category: 'Date', description: 'Date picker' },
  { type: 'date', label: 'Date & Time', icon: Clock, category: 'Date', description: 'Date and time picker' },

  // Choice
  { type: 'select', label: 'Dropdown', icon: ChevronDownSquare, category: 'Choice', description: 'Single select dropdown' },
  { type: 'checkbox', label: 'Checkbox', icon: CheckSquare, category: 'Choice', description: 'Checkbox toggle' },
  { type: 'multi-select', label: 'Multi-select', icon: ListFilter, category: 'Choice', description: 'Select multiple tags' },

  // Media
  { type: 'file', label: 'Attachments', icon: Paperclip, category: 'Media', description: 'Upload documents & files' },
  { type: 'file', label: 'Image', icon: ImageIcon, category: 'Media', description: 'Image asset upload' },
]

const CATEGORIES = ['Text', 'Date', 'Choice', 'Media']

const CATEGORY_LABELS = {
  Text: 'Text Elements',
  Date: 'Date Elements',
  Choice: 'Multi Elements',
  Media: 'Media Elements',
}

const GROUPED = CATEGORIES.map((cat) => ({
  cat,
  items: PALETTE_ITEMS.filter((item) => item.category === cat),
}))

/**
 * Side panel with every clickable field component, grouped by category.
 * `compact` renders the same data as a horizontal mobile strip.
 *
 * Memoised because the builder re-renders on every keystroke in the
 * inspector, and the palette never changes while editing.
 */
function ComponentPalette({ onAddField, compact = false }) {
  if (compact) {
    return (
      <div className="flex items-center gap-2 overflow-x-auto px-4 py-3 lg:hidden">
        {PALETTE_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={`${item.type}-${item.label}`}
              type="button"
              onClick={() => onAddField(item.type, item.label)}
              title={item.description}
              className="flex shrink-0 items-center gap-1.5 rounded-[3px] border border-edge bg-surface-2 px-2.5 py-1.5 text-muted transition-colors duration-base ease-standard hover:border-edge-strong hover:bg-surface-hover hover:text-ink"
            >
              <Icon className="size-3.5 text-brand-400" aria-hidden="true" />
              <span className="text-xs font-medium whitespace-nowrap">{item.label}</span>
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <aside className="hidden h-full w-64 shrink-0 flex-col overflow-hidden border-r border-edge-subtle bg-surface-1 lg:flex xl:w-72">
      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {GROUPED.map(
          ({ cat, items }) =>
            items.length > 0 && (
              <div key={cat}>
                <div className="mb-2 px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-subtle">
                  {CATEGORY_LABELS[cat]}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {items.map((item, idx) => {
                    const Icon = item.icon
                    return (
                      <button
                        key={`${item.type}-${idx}`}
                        type="button"
                        onClick={() => onAddField(item.type, item.label)}
                        title={item.description}
                        className="group flex items-center justify-between rounded-[3px] border border-edge bg-surface-2 p-2 text-left transition-colors duration-base ease-standard hover:border-edge-strong hover:bg-surface-hover"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Icon className="size-3.5 shrink-0 text-brand-400" aria-hidden="true" />
                          <span className="truncate text-xs font-medium text-muted group-hover:text-ink">
                            {item.label}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ),
        )}
      </div>
    </aside>
  )
}

export default memo(ComponentPalette)