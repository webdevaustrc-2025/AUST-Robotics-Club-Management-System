import { useState } from 'react'
import { Check, CheckCircle2, Copy, ExternalLink } from 'lucide-react'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import { copyToClipboard } from '../../../shared-features/frontend/utils/clipboard.js'
import { getPublicUrl } from '../services/formService.js'

/**
 * Success + share dialog shown when a form is published, and also reused as the
 * "share the public link" dialog from the form list. The embedded Copy control
 * is the single, proven place to grab the link.
 */
function PublishSuccessModal({
  formKey,
  formName,
  onClose,
  title = 'Form published',
  description = 'Applicants can respond right away. No sign-in is required.',
}) {
  const [copied, setCopied] = useState(false)
  const url = formKey ? getPublicUrl(formKey) : ''

  const handleCopy = async () => {
    if (!url) return
    const ok = await copyToClipboard(url)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    }
  }

  return (
    <Modal isOpen={Boolean(formKey)} onClose={onClose} title={title}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-md border border-brand-500/40 bg-brand-500/10 p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-brand-500/40 bg-brand-500/15 text-brand-400">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-sm font-bold text-ink">
              {formName ? `“${formName}”` : 'This form'} — share the link
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-semibold text-muted">Public link</p>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={url}
              onFocus={(event) => event.target.select()}
              aria-label="Public form link"
              className="h-10 min-w-0 flex-1 rounded-[3px] border border-edge-strong bg-surface-2 px-3 font-mono text-xs text-brand-300 outline-none focus:border-brand-500"
            />
            <Button
              onClick={handleCopy}
              size="sm"
              className="shrink-0 bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30"
              title="Copy the public link"
            >
              {copied ? (
                <Check className="size-3.5" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </Button>
          </div>
        </div>

        <div className="flex justify-between gap-2 border-t border-edge-subtle pt-4">
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-[3px] px-3 py-2 text-xs font-medium text-brand-400 transition-colors duration-base ease-standard hover:bg-surface-2 hover:text-ink"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            Open form
          </a>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default PublishSuccessModal