import { useCallback, useEffect, useState } from 'react'
import { CalendarClock, Edit3, Layers, Plus, Trash2, UserCheck } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import eventOperationsService from '../services/eventOperationsService.js'

const INPUT_CLASS =
  'w-full rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-faint transition duration-fast ease-standard focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/70'

const SESSION_STATUSES = ['SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED']

const STATUS_VARIANTS = {
  SCHEDULED: 'info',
  ACTIVE: 'success',
  COMPLETED: 'neutral',
  CANCELLED: 'danger',
}

function toDatetimeLocal(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function buildInitialSession(session) {
  if (!session) {
    return { name: '', segment_id: '', start_at: '', end_at: '', status: 'SCHEDULED' }
  }
  return {
    name: session.name || '',
    segment_id: session.segment_id ? String(session.segment_id) : '',
    start_at: toDatetimeLocal(session.start_at),
    end_at: toDatetimeLocal(session.end_at),
    status: session.status || 'SCHEDULED',
  }
}

function SessionEditorModal({ isOpen, session, segments, onClose, onSave }) {
  const isEditing = Boolean(session)
  const [form, setForm] = useState(() => buildInitialSession(session))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.name.trim()) {
      setError('Session name is required.')
      return
    }
    const payload = {
      name: form.name.trim(),
      segment_id: form.segment_id ? Number(form.segment_id) : null,
      start_at: form.start_at ? new Date(form.start_at).toISOString() : null,
      end_at: form.end_at ? new Date(form.end_at).toISOString() : null,
      status: form.status,
    }
    setSaving(true)
    try {
      await onSave(payload)
      onClose()
    } catch (err) {
      setError(err.message || 'Unable to save session.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal isOpen={isOpen} title={isEditing ? 'Edit Session' : 'Add Event Session'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-sm border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="session-name" className="mb-1 block text-xs font-medium text-muted">
            Session Name <span className="text-danger">*</span>
          </label>
          <input
            id="session-name"
            type="text"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g., Day 1 Check-in, Workshop Session, Final Round"
            className={INPUT_CLASS}
            autoFocus
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="session-segment" className="mb-1 block text-xs font-medium text-muted">
              Linked Segment <span className="text-faint">(optional)</span>
            </label>
            <select
              id="session-segment"
              value={form.segment_id}
              onChange={(e) => setForm((p) => ({ ...p, segment_id: e.target.value }))}
              className={INPUT_CLASS}
            >
              <option value="">All event participants</option>
              {segments.map((seg) => (
                <option key={seg.segment_id} value={seg.segment_id}>
                  {seg.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="session-status" className="mb-1 block text-xs font-medium text-muted">
              Status
            </label>
            <select
              id="session-status"
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              className={INPUT_CLASS}
            >
              {SESSION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="session-start" className="mb-1 block text-xs font-medium text-muted">
              Start Time
            </label>
            <input
              id="session-start"
              type="datetime-local"
              value={form.start_at}
              onChange={(e) => setForm((p) => ({ ...p, start_at: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="session-end" className="mb-1 block text-xs font-medium text-muted">
              End Time
            </label>
            <input
              id="session-end"
              type="datetime-local"
              value={form.end_at}
              onChange={(e) => setForm((p) => ({ ...p, end_at: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-edge-subtle pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEditing ? 'Save Changes' : 'Create Session'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function SessionsPanel({ eventId, onSessionsChange, onOpenAttendance }) {
  const [sessions, setSessions] = useState([])
  const [segments, setSegments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingSession, setEditingSession] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const refresh = useCallback(async () => {
    try {
      const [sessData, segData] = await Promise.all([
        eventOperationsService.listSessions(eventId),
        eventOperationsService.listSegments(eventId),
      ])
      const list = sessData.sessions || []
      setSessions(list)
      setSegments(segData.segments || [])
      onSessionsChange?.(list.length)
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load event sessions.')
    } finally {
      setLoading(false)
    }
  }, [eventId, onSessionsChange])

  useEffect(() => {
    let active = true
    async function init() {
      try {
        const [sessData, segData] = await Promise.all([
          eventOperationsService.listSessions(eventId),
          eventOperationsService.listSegments(eventId),
        ])
        if (!active) return
        const list = sessData.sessions || []
        setSessions(list)
        setSegments(segData.segments || [])
        onSessionsChange?.(list.length)
        setError('')
      } catch (err) {
        if (active) setError(err.message || 'Unable to load event sessions.')
      } finally {
        if (active) setLoading(false)
      }
    }
    init()
    return () => {
      active = false
    }
  }, [eventId, onSessionsChange])

  const showToast = (type, message) => {
    setFeedback({ type, message })
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 4000)
  }

  const handleSave = async (payload) => {
    if (!editingSession) {
      await eventOperationsService.createSession(eventId, payload)
      showToast('success', `Session "${payload.name}" created.`)
    } else {
      await eventOperationsService.updateSession(eventId, editingSession.session_id, payload)
      showToast('success', `Session "${payload.name}" updated.`)
    }
    await refresh()
  }

  const handleStatusChange = async (session, status) => {
    setBusyId(session.session_id)
    try {
      await eventOperationsService.setSessionStatus(eventId, session.session_id, status)
      showToast('success', `"${session.name}" set to ${status}.`)
      await refresh()
    } catch (err) {
      showToast('danger', err.message || 'Unable to update session status.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (session) => {
    if (session.attendance_count > 0) {
      showToast(
        'danger',
        `Cannot delete "${session.name}" because attendance exists. Set status to CANCELLED instead.`,
      )
      return
    }
    if (!window.confirm(`Permanently delete session "${session.name}"?`)) return
    setBusyId(session.session_id)
    try {
      await eventOperationsService.deleteSession(eventId, session.session_id)
      showToast('success', `Session "${session.name}" deleted.`)
      await refresh()
    } catch (err) {
      showToast('danger', err.message || 'Unable to delete session.')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return <Loader label="Loading event sessions" />
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-lg border border-edge bg-surface-1 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">Event Sessions</h2>
          <p className="text-xs text-subtle">
            Schedule Day 1, Day 2, workshop, competition, or segment-linked sessions for attendance
            tracking.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditingSession(null)
            setEditorOpen(true)
          }}
        >
          <Plus size={15} /> Add Session
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-sm ${
            feedback.type === 'danger'
              ? 'border-danger/35 bg-danger/10 text-danger'
              : 'border-brand-500/35 bg-brand-500/10 text-brand-300'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-14 text-center">
          <div className="mb-3 grid size-12 place-items-center rounded-md border border-edge bg-surface-2 text-brand-400">
            <CalendarClock size={22} />
          </div>
          <h3 className="font-display text-lg font-semibold text-ink">No sessions created yet</h3>
          <p className="mt-1 max-w-md text-sm text-subtle">
            Create sessions such as Day 1, Day 2, Workshop, or Competition rounds to start recording
            participant attendance.
          </p>
          <Button
            className="mt-5"
            onClick={() => {
              setEditingSession(null)
              setEditorOpen(true)
            }}
          >
            <Plus size={16} /> Create First Session
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => {
            const isBusy = busyId === session.session_id
            return (
              <div
                key={session.session_id}
                className="flex flex-col gap-4 rounded-lg border border-edge bg-surface-1 p-4 transition duration-fast ease-standard hover:border-edge-strong sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-semibold text-ink">
                      {session.name}
                    </h3>
                    <Badge variant={STATUS_VARIANTS[session.status] || 'neutral'} dot>
                      {session.status}
                    </Badge>
                    {session.segment_name && (
                      <Badge variant="neutral">
                        <Layers size={11} /> {session.segment_name}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-subtle">
                    <span>
                      {session.start_at ? new Date(session.start_at).toLocaleString() : 'Start TBD'}
                      {session.end_at ? ` → ${new Date(session.end_at).toLocaleString()}` : ''}
                    </span>
                    <span aria-hidden="true">•</span>
                    <span>
                      {session.attendance_count} recorded ({session.present_count} present,{' '}
                      {session.checked_out_count} checked out)
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-end sm:self-start">
                  <select
                    aria-label={`Change status for ${session.name}`}
                    value={session.status}
                    disabled={isBusy}
                    onChange={(e) => handleStatusChange(session, e.target.value)}
                    className="h-9 rounded-sm border border-edge bg-surface-2 px-2.5 text-xs text-ink focus:border-brand-500 focus:outline-none"
                  >
                    {SESSION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  {onOpenAttendance && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onOpenAttendance(session.session_id)}
                    >
                      <UserCheck size={14} /> Attendance
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => {
                      setEditingSession(session)
                      setEditorOpen(true)
                    }}
                  >
                    <Edit3 size={13} /> Edit
                  </Button>
                  <button
                    type="button"
                    disabled={isBusy || session.attendance_count > 0}
                    onClick={() => handleDelete(session)}
                    title={
                      session.attendance_count > 0
                        ? 'Cannot delete session with attendance records — cancel it instead'
                        : 'Delete unused session'
                    }
                    aria-label={`Delete ${session.name}`}
                    className="grid size-9 place-items-center rounded-sm border border-edge bg-surface-2 text-subtle transition duration-fast ease-standard hover:border-danger/50 hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editorOpen && (
        <SessionEditorModal
          key={editingSession ? editingSession.session_id : 'new-session'}
          isOpen={editorOpen}
          session={editingSession}
          segments={segments}
          onClose={() => setEditorOpen(false)}
          onSave={handleSave}
        />
      )}
    </div>
  )
}

export default SessionsPanel
