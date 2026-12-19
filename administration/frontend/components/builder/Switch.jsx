import cn from '../../utils/cn.js'

/**
 * Accessible toggle control. Module-local primitive for the builder until it
 * migrates to shared-features per COMPONENT_STANDARDS.
 */
function Switch({ checked, onChange, label, description, disabled }) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-3 select-none',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 rounded-full border border-transparent transition-colors duration-base ease-standard',
          checked ? 'bg-brand-600' : 'bg-surface-3',
        )}
      >
        <span
          className={cn(
            'pointer-events-none inline-block size-4 translate-x-0 transform rounded-full bg-white shadow-sm transition-transform duration-base ease-standard',
            checked && 'translate-x-4',
          )}
        />
      </button>
      {(label || description) && (
        <span className="text-left">
          {label && <span className="block text-xs font-medium text-ink">{label}</span>}
          {description && <span className="block text-[11px] text-subtle">{description}</span>}
        </span>
      )}
    </label>
  )
}

export default Switch