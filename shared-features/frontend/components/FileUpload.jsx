import { useRef, useState } from 'react'
import { FileCheck2, FileUp, Loader2, X } from 'lucide-react'

/**
 * Shared file upload primitive (design contract §21).
 *
 * Presentational + transport only: the caller supplies `onUpload(file)`, which
 * should POST to the shared file API and resolve with the stored metadata
 * (`{ file_id, original_name, public_url, ... }`). The resulting value is a
 * single object so Business modules can persist just the `file_id`.
 *
 * Supports browse, drag/drop, upload progress state, remove/retry, error
 * messaging, allowed types, a max size and an accessible input.
 */

function joinClasses(...classes) {
  return classes.filter(Boolean).join(' ')
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return null
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function FileUpload({
  value = null,
  onChange,
  onUpload,
  accept,
  maxSizeBytes,
  disabled = false,
  hint,
  id,
}) {
  const inputRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const [dragActive, setDragActive] = useState(false)

  const openPicker = () => {
    if (disabled || uploading) return
    inputRef.current?.click()
  }

  const handleFile = async (file) => {
    if (!file) return
    setError(null)

    if (Number.isFinite(maxSizeBytes) && file.size > maxSizeBytes) {
      setError(`The file is too large. Maximum size is ${formatBytes(maxSizeBytes)}.`)
      return
    }

    setUploading(true)
    try {
      const uploaded = await onUpload(file)
      onChange(uploaded)
    } catch (uploadError) {
      setError(uploadError?.message || 'The file could not be uploaded.')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleInputChange = (event) => handleFile(event.target.files?.[0])

  const handleDrop = (event) => {
    event.preventDefault()
    setDragActive(false)
    if (disabled || uploading) return
    handleFile(event.dataTransfer.files?.[0])
  }

  const remove = () => {
    setError(null)
    onChange(null)
  }

  if (value?.file_id) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[3px] border border-edge bg-surface-2 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <FileCheck2 className="size-4 shrink-0 text-brand-400" aria-hidden="true" />
          <div className="min-w-0">
            {value.public_url ? (
              <a
                href={value.public_url}
                target="_blank"
                rel="noreferrer"
                className="block truncate text-sm font-medium text-ink underline-offset-2 hover:underline"
              >
                {value.original_name || 'Uploaded file'}
              </a>
            ) : (
              <p className="truncate text-sm font-medium text-ink">
                {value.original_name || 'Uploaded file'}
              </p>
            )}
            {formatBytes(value.file_size_bytes) && (
              <p className="text-[11px] text-subtle">{formatBytes(value.file_size_bytes)}</p>
            )}
          </div>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={remove}
            className="grid size-7 shrink-0 place-items-center rounded-[3px] text-subtle transition-colors duration-base ease-standard hover:bg-surface-hover hover:text-danger"
            aria-label="Remove uploaded file"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    )
  }

  return (
    <div>
      <button
        type="button"
        onClick={openPicker}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled && !uploading) setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        disabled={disabled || uploading}
        className={joinClasses(
          'flex w-full flex-col items-center justify-center rounded-[3px] border border-dashed p-6 text-center transition-colors duration-base ease-standard',
          dragActive
            ? 'border-brand-500 bg-brand-500/10'
            : 'border-edge-strong bg-surface-2/60 hover:bg-surface-3',
          (disabled || uploading) && 'cursor-not-allowed opacity-70',
        )}
      >
        {uploading ? (
          <>
            <Loader2 className="mb-2 size-5 animate-spin text-brand-400" aria-hidden="true" />
            <p className="text-sm font-medium text-muted">Uploading…</p>
          </>
        ) : (
          <>
            <FileUp className="mb-2 size-5 text-subtle" aria-hidden="true" />
            <p className="text-sm font-medium text-muted">
              Drag &amp; drop a file here, or <span className="text-brand-400">browse</span>
            </p>
            <p className="mt-1 text-xs text-faint">
              {hint || 'PNG, JPG, WEBP or PDF'}
              {Number.isFinite(maxSizeBytes) ? ` · up to ${formatBytes(maxSizeBytes)}` : ''}
            </p>
          </>
        )}
      </button>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={handleInputChange}
        disabled={disabled || uploading}
        tabIndex={-1}
      />

      {error && (
        <p role="alert" className="mt-1.5 text-[11px] text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

export default FileUpload
