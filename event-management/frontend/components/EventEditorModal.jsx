import { useState } from 'react'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'

const INPUT_CLASS =
  'w-full rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-faint transition duration-fast ease-standard focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/70 disabled:cursor-not-allowed disabled:opacity-50'

const EVENT_STATUSES = ['DRAFT', 'PUBLISHED', 'OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED']

function toDatetimeLocal(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function buildInitialEvent(event) {
  if (!event) {
    return {
      name: '',
      description: '',
      event_type: '',
      venue: '',
      start_at: '',
      end_at: '',
      registration_open_at: '',
      registration_close_at: '',
      status: 'DRAFT',
      organizer_reference: '',
    }
  }
  return {
    name: event.name || '',
    description: event.description || '',
    event_type: event.event_type || '',
    venue: event.venue || '',
    start_at: toDatetimeLocal(event.start_at),
    end_at: toDatetimeLocal(event.end_at),
    registration_open_at: toDatetimeLocal(event.registration_open_at),
    registration_close_at: toDatetimeLocal(event.registration_close_at),
    status: event.status || 'DRAFT',
    organizer_reference: event.organizer_reference || '',
  }
}

function EventEditorModal({ isOpen, event = null, onClose, onSave }) {
  const isEditing = Boolean(event)
  const [form, setForm] = useState(() => buildInitialEvent(event))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.name.trim()) {
      setError('Event name is required.')
      return
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      event_type: form.event_type.trim() || null,
      venue: form.venue.trim() || null,
      start_at: form.start_at ? new Date(form.start_at).toISOString() : null,
      end_at: form.end_at ? new Date(form.end_at).toISOString() : null,
      registration_open_at: form.registration_open_at
        ? new Date(form.registration_open_at).toISOString()
        : null,
      registration_close_at: form.registration_close_at
        ? new Date(form.registration_close_at).toISOString()
        : null,
      status: form.status,
      organizer_reference: form.organizer_reference.trim() || null,
    }

    setSaving(true)
    try {
      await onSave(payload)
      onClose()
    } catch (err) {
      setError(err.message || 'Unable to save event.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal isOpen={isOpen} title={isEditing ? 'Edit Event' : 'Create New Event'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
        {error && (
          <div
            role="alert"
            className="rounded-sm border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="event-editor-name" className="mb-1 block text-xs font-medium text-muted">
            Event Name <span className="text-danger">*</span>
          </label>
          <input
            id="event-editor-name"
            type="text"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            placeholder="e.g., AUST Robotics Summit 2026"
            className={INPUT_CLASS}
            autoFocus
          />
        </div>

        <div>
          <label
            htmlFor="event-editor-description"
            className="mb-1 block text-xs font-medium text-muted"
          >
            Description
          </label>
          <textarea
            id="event-editor-description"
            rows={3}
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            placeholder="Brief overview of the event..."
            className={`${INPUT_CLASS} resize-y`}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-editor-type" className="mb-1 block text-xs font-medium text-muted">
              Event Type
            </label>
            <input
              id="event-editor-type"
              type="text"
              value={form.event_type}
              onChange={(e) => update('event_type', e.target.value)}
              placeholder="e.g., Competition, Workshop"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="event-editor-status"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Status
            </label>
            <select
              id="event-editor-status"
              value={form.status}
              onChange={(e) => update('status', e.target.value)}
              className={INPUT_CLASS}
            >
              {EVENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="event-editor-venue"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Venue
            </label>
            <input
              id="event-editor-venue"
              type="text"
              value={form.venue}
              onChange={(e) => update('venue', e.target.value)}
              placeholder="e.g., AUST Auditorium"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="event-editor-organizer"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Organizer Reference
            </label>
            <input
              id="event-editor-organizer"
              type="text"
              value={form.organizer_reference}
              onChange={(e) => update('organizer_reference', e.target.value)}
              placeholder="e.g., AUSTRC"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="event-editor-start"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Start Date &amp; Time
            </label>
            <input
              id="event-editor-start"
              type="datetime-local"
              value={form.start_at}
              onChange={(e) => update('start_at', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="event-editor-end" className="mb-1 block text-xs font-medium text-muted">
              End Date &amp; Time
            </label>
            <input
              id="event-editor-end"
              type="datetime-local"
              value={form.end_at}
              onChange={(e) => update('end_at', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="event-editor-reg-open"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Registration Opens
            </label>
            <input
              id="event-editor-reg-open"
              type="datetime-local"
              value={form.registration_open_at}
              onChange={(e) => update('registration_open_at', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="event-editor-reg-close"
              className="mb-1 block text-xs font-medium text-muted"
            >
              Registration Closes
            </label>
            <input
              id="event-editor-reg-close"
              type="datetime-local"
              value={form.registration_close_at}
              onChange={(e) => update('registration_close_at', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-edge-subtle pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEditing ? 'Save Changes' : 'Create Event'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default EventEditorModal
