import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

const SIZES = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
}

function Modal({ isOpen, title, onClose, children, size = 'md' }) {
  if (!isOpen) return null

  const panelWidth = SIZES[size] || SIZES.md

  return createPortal(
    <div
      className="fixed inset-0 z-60 flex animate-fade-in items-center justify-center bg-black/60 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[calc(100dvh-2rem)] w-full animate-rise flex-col overflow-hidden rounded-lg border border-edge bg-surface-2 shadow-lg ${panelWidth}`}
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-edge-subtle p-5">
          <h2 className="text-[1.0625rem]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 place-items-center rounded-sm text-subtle transition duration-base ease-standard hover:bg-surface-hover hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export default Modal
