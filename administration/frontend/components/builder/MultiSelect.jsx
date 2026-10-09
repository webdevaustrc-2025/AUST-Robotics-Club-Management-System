import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronsUpDown, Search, X } from 'lucide-react'
import cn from '../../utils/cn.js'

const TRIGGER =
  'flex min-h-9 w-full items-center justify-between gap-2 rounded-[3px] border border-edge-strong bg-surface-2 px-2.5 py-1.5 text-left text-xs transition-colors duration-base ease-standard outline-none focus-visible:border-brand-500'

/**
 * Multi-select combobox modelled on the shadcn "multiple combobox" pattern,
 * rebuilt with AUSTRC design tokens (no external UI dependency).
 *
 * Controlled via `value`/`onChange`, or uncontrolled when `value` is omitted.
 * `disabled` renders a static, non-interactive trigger for builder previews.
 */
function MultiSelect({
  options = [],
  value,
  defaultValue = [],
  onChange,
  placeholder = 'Select options...',
  emptyText = 'No options found.',
  disabled = false,
  className,
}) {
  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = useState(defaultValue)
  const selectedValues = useMemo(
    () => (isControlled ? value || [] : internalValue),
    [isControlled, value, internalValue],
  )

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [coords, setCoords] = useState(null)

  const triggerRef = useRef(null)
  const popoverRef = useRef(null)
  const searchRef = useRef(null)

  const activeOptions = useMemo(
    () => options.filter((option) => option.is_active !== false),
    [options],
  )

  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues])

  const selectedOptions = useMemo(
    () => activeOptions.filter((option) => selectedSet.has(option.value)),
    [activeOptions, selectedSet],
  )

  const filteredOptions = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return activeOptions
    return activeOptions.filter(
      (option) =>
        (option.label || '').toLowerCase().includes(needle) ||
        (option.value || '').toLowerCase().includes(needle),
    )
  }, [activeOptions, query])

  const updatePosition = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const estimatedHeight = 280
    const openUp =
      rect.bottom + estimatedHeight > window.innerHeight && rect.top > estimatedHeight
    setCoords({
      left: rect.left,
      top: openUp ? Math.max(8, rect.top - estimatedHeight - 4) : rect.bottom + 4,
      width: rect.width,
    })
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
  }, [])

  useLayoutEffect(() => {
    if (open) updatePosition()
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event) => {
      if (triggerRef.current?.contains(event.target)) return
      if (popoverRef.current?.contains(event.target)) return
      close()
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') close()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, close, updatePosition])

  useEffect(() => {
    if (open) searchRef.current?.focus()
  }, [open])

  const commit = (next) => {
    if (!isControlled) setInternalValue(next)
    onChange?.(next)
  }

  const toggleValue = (optionValue) => {
    if (disabled) return
    if (selectedSet.has(optionValue)) {
      commit(selectedValues.filter((item) => item !== optionValue))
    } else {
      commit([...selectedValues, optionValue])
    }
  }

  const removeValue = (optionValue) => (event) => {
    event.stopPropagation()
    if (disabled) return
    commit(selectedValues.filter((item) => item !== optionValue))
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => {
          if (disabled) return
          if (open) close()
          else setOpen(true)
        }}
        className={cn(TRIGGER, disabled && 'cursor-default', className)}
      >
        {selectedOptions.length > 0 ? (
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            {selectedOptions.map((option) => (
              <span
                key={option.value}
                className="inline-flex items-center gap-1 rounded-[3px] border border-brand-500/40 bg-brand-500/10 px-1.5 py-0.5 text-[11px] text-brand-300"
              >
                {option.label}
                {!disabled && (
                  <span
                    role="button"
                    tabIndex={-1}
                    aria-label={`Remove ${option.label}`}
                    onMouseDown={removeValue(option.value)}
                    className="grid place-items-center rounded-full text-brand-300/70 transition-colors hover:text-brand-300"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </span>
                )}
              </span>
            ))}
          </span>
        ) : (
          <span className="flex-1 truncate text-faint">{placeholder}</span>
        )}
        <ChevronsUpDown className="ml-1 size-3.5 shrink-0 text-subtle" aria-hidden="true" />
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ position: 'fixed', left: coords.left, top: coords.top, width: coords.width }}
            className="z-80 overflow-hidden rounded-md border border-edge bg-surface-2 shadow-lg"
          >
            <div className="flex items-center gap-2 border-b border-edge-subtle px-2.5">
              <Search className="size-3.5 shrink-0 text-subtle" aria-hidden="true" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search..."
                className="h-9 w-full bg-transparent text-xs text-ink placeholder:text-faint outline-none"
              />
            </div>

            <div role="listbox" className="max-h-56 overflow-y-auto p-1">
              {filteredOptions.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs text-subtle">{emptyText}</p>
              ) : (
                filteredOptions.map((option) => {
                  const isSelected = selectedSet.has(option.value)
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => toggleValue(option.value)}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-[3px] px-2 py-1.5 text-left text-xs transition-colors duration-fast',
                        isSelected ? 'text-ink' : 'text-muted',
                        'hover:bg-surface-hover',
                      )}
                    >
                      <Check
                        className={cn(
                          'size-3.5 shrink-0 text-brand-400',
                          isSelected ? 'opacity-100' : 'opacity-0',
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate">{option.label}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

export default MultiSelect
