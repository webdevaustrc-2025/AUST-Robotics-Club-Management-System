/**
 * Copies text to the clipboard and returns whether the copy succeeded.
 *
 * Uses the async Clipboard API when available (secure contexts) and falls back
 * to a hidden textarea + `document.execCommand('copy')` everywhere else, so the
 * "Copy public link" actions work even on http:// LAN addresses or older
 * browsers where `navigator.clipboard` may be missing or rejected.
 */
export async function copyToClipboard(text) {
  if (typeof text !== 'string') return false

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to the legacy path below.
    }
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '0'
    textarea.style.left = '0'
    textarea.style.width = '2em'
    textarea.style.height = '2em'
    textarea.style.padding = '0'
    textarea.style.border = 'none'
    textarea.style.outline = 'none'
    textarea.style.boxShadow = 'none'
    textarea.style.background = 'transparent'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    textarea.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

export default copyToClipboard