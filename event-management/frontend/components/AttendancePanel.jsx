import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarClock, LogIn, LogOut, Search, UserCheck } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import eventOperationsService from '../services/eventOperationsService.js'

const STATUS_OPTIONS = ['PRESENT', 'LATE', 'CHECKED_OUT', 'ABSENT', 'EXCUSED']

const STATUS_BADGE = {
  PRESENT: 'success',
  CHECKED_OUT: 'info',
  LATE: 'warning',
  ABSENT: 'danger',
  EXCUSED: 'neutral',
}

function AttendancePanel({ eventId, initialSessionId = '', onGoToSessions }) {
  const [sessions, setSessions] = useState([])
  const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId)
  const [participants, setParticipants] = useState([])
  const [operators, setOperators] = useState([])
  const [operatorUserId, setOperatorUserId] = useState('')
  const [search, setSearch] = useState('')
  const [loadingSessions, setLoadingSessions] = useState(true)
  const [loadingAttendance, setLoadingAttendance] = useState(false)
  const [busyRegId, setBusyRegId] = useState(null)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    let active = true
    async function initSessions() {
      try {
        const data = await eventOperationsService.listSessions(eventId)
        if (!active) return
        const list = data.sessions || []
        setSessions(list)
        if (list.length > 0) {
          const matchesInitial =
            initialSessionId && list.some((s) => String(s.session_id) === String(initialSessionId))
          setSelectedSessionId(matchesInitial ? String(initialSessionId) : String(list[0].session_id))
        }
        setError('')
      } catch (err) {
        if (active) setError(err.message || 'Unable to load sessions for attendance.')
      } finally {
        if (active) setLoadingSessions(false)
      }
    }
    initSessions()
    return () => {
      active = false
    }
  }, [eventId, initialSessionId])

  const loadAttendance = useCallback(
    async (sessionId) => {
      if (!sessionId) return
      try {
        const data = await eventOperationsService.getSessionAttendance(eventId, sessionId)
        setParticipants(data.participants || [])
        setOperators(data.operators || [])
        setError('')
      } catch (err) {
        setError(err.message || 'Unable to load attendance list.')
      } finally {
        setLoadingAttendance(false)
      }
    },
    [eventId],
  )

  useEffect(() => {
    if (!selectedSessionId) return
    let active = true
    async function fetchList() {
      try {
        const data = await eventOperationsService.getSessionAttendance(eventId, selectedSessionId)
        if (!active) return
        setParticipants(data.participants || [])
        setOperators(data.operators || [])
        setError('')
      } catch (err) {
        if (active) setError(err.message || 'Unable to load attendance list.')
      } finally {
        if (active) setLoadingAttendance(false)
      }
    }
    fetchList()
    return () => {
      active = false
    }
  }, [eventId, selectedSessionId])

  const showToast = (type, message) => {
    setFeedback({ type, message })
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 3500)
  }

  const handleCheckIn = async (row) => {
    setBusyRegId(row.registration_id)
    try {
      await eventOperationsService.checkIn(eventId, selectedSessionId, {
        registration_id: row.registration_id,
        operator_user_id: operatorUserId || null,
      })
      showToast('success', `${row.display_name_snapshot} checked in.`)
      await loadAttendance(selectedSessionId)
    } catch (err) {
      showToast('danger', err.message || 'Check-in failed.')
    } finally {
      setBusyRegId(null)
    }
  }

  const handleCheckOut = async (row) => {
    setBusyRegId(row.registration_id)
    try {
      await eventOperationsService.checkOut(eventId, selectedSessionId, {
        registration_id: row.registration_id,
        operator_user_id: operatorUserId || null,
      })
      showToast('success', `${row.display_name_snapshot} checked out.`)
      await loadAttendance(selectedSessionId)
    } catch (err) {
      showToast('danger', err.message || 'Check-out failed.')
    } finally {
      setBusyRegId(null)
    }
  }

  const handleStatusChange = async (row, status) => {
    if (!status) return
    setBusyRegId(row.registration_id)
    try {
      await eventOperationsService.setAttendanceStatus(
        eventId,
        selectedSessionId,
        row.registration_id,
        { status, operator_user_id: operatorUserId || null },
      )
      showToast('success', `${row.display_name_snapshot} marked ${status}.`)
      await loadAttendance(selectedSessionId)
    } catch (err) {
      showToast('danger', err.message || 'Unable to update attendance status.')
    } finally {
      setBusyRegId(null)
    }
  }

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return participants
    return participants.filter((p) => {
      return (
        p.display_name_snapshot?.toLowerCase().includes(q) ||
        p.email_snapshot?.toLowerCase().includes(q) ||
        p.registration_number?.toLowerCase().includes(q)
      )
    })
  }, [participants, search])

  const counts = useMemo(() => {
    const tally = { PRESENT: 0, LATE: 0, CHECKED_OUT: 0, ABSENT: 0, PENDING: 0 }
    for (const p of participants) {
      const st = p.attendance_status
      if (!st) tally.PENDING += 1
      else if (tally[st] !== undefined) tally[st] += 1
    }
    return tally
  }, [participants])

  if (loadingSessions) {
    return <Loader label="Loading sessions" />
  }

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-14 text-center">
        <div className="mb-3 grid size-12 place-items-center rounded-md border border-edge bg-surface-2 text-brand-400">
          <CalendarClock size={22} />
        </div>
        <h3 className="font-display text-lg font-semibold text-ink">No sessions available</h3>
        <p className="mt-1 max-w-md text-sm text-subtle">
          Create an event session first (such as Day 1 or Workshop Session) before recording
          attendance.
        </p>
        {onGoToSessions && (
          <Button className="mt-5" onClick={onGoToSessions}>
            Create a Session
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="grid gap-4 rounded-lg border border-edge bg-surface-1 p-4 md:grid-cols-[1fr_1fr_1fr]">
        <div>
          <label htmlFor="attendance-session" className="mb-1 block text-xs font-medium text-muted">
            Active Session
          </label>
          <select
            id="attendance-session"
            value={selectedSessionId}
            onChange={(e) => {
              setLoadingAttendance(true)
              setSelectedSessionId(e.target.value)
            }}
            className="w-full rounded-sm border border-edge bg-surface-2 px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none"
          >
            {sessions.map((s) => (
              <option key={s.session_id} value={s.session_id}>
                {s.name} ({s.status})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="attendance-operator" className="mb-1 block text-xs font-medium text-muted">
            Operator / Staff <span className="text-faint">(until auth wired)</span>
          </label>
          <select
            id="attendance-operator"
            value={operatorUserId}
            onChange={(e) => setOperatorUserId(e.target.value)}
            className="w-full rounded-sm border border-edge bg-surface-2 px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none"
          >
            <option value="">Unspecified operator</option>
            {operators.map((op) => (
              <option key={op.event_staff_id} value={op.user_id}>
                {op.full_name || op.email} — {op.role_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="attendance-search" className="mb-1 block text-xs font-medium text-muted">
            Find Participant
          </label>
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              aria-hidden="true"
            />
            <input
              id="attendance-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, email, or reg #"
              className="w-full rounded-sm border border-edge bg-surface-2 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-faint focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Present', value: counts.PRESENT, color: 'text-brand-300' },
          { label: 'Checked Out', value: counts.CHECKED_OUT, color: 'text-info' },
          { label: 'Late', value: counts.LATE, color: 'text-warning' },
          { label: 'Absent', value: counts.ABSENT, color: 'text-danger' },
          { label: 'Pending', value: counts.PENDING, color: 'text-muted' },
        ].map((metric) => (
          <div key={metric.label} className="rounded-md border border-edge-subtle bg-surface-1 p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-subtle">
              {metric.label}
            </p>
            <p className={`mt-1 font-display text-2xl font-semibold ${metric.color}`}>
              {metric.value}
            </p>
          </div>
        ))}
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

      {loadingAttendance ? (
        <Loader label="Loading participants" />
      ) : filteredParticipants.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-12 text-center">
          <div className="mb-3 grid size-11 place-items-center rounded-md border border-edge bg-surface-2 text-subtle">
            <UserCheck size={20} />
          </div>
          <p className="text-sm font-medium text-ink">
            {participants.length === 0
              ? 'No registered participants for this event yet.'
              : 'No participants match your search.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-edge bg-surface-1">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead className="border-b border-edge-subtle bg-surface-2/70">
              <tr className="font-mono text-[11px] uppercase tracking-[0.08em] text-subtle">
                <th className="px-4 py-3">Participant</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Check-in / Check-out</th>
                <th className="px-4 py-3">Operator</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge-subtle">
              {filteredParticipants.map((row) => {
                const isBusy = busyRegId === row.registration_id
                const status = row.attendance_status
                return (
                  <tr
                    key={row.registration_id}
                    className="transition duration-fast ease-standard hover:bg-surface-2/50"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{row.display_name_snapshot}</div>
                      <div className="mt-0.5 text-xs text-subtle">
                        <code className="font-mono text-[11px] text-muted">
                          {row.registration_number}
                        </code>
                        {row.email_snapshot ? ` • ${row.email_snapshot}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {status ? (
                        <Badge variant={STATUS_BADGE[status] || 'neutral'} dot>
                          {status}
                        </Badge>
                      ) : (
                        <Badge variant="neutral">Not recorded</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-subtle">
                      <div>
                        In:{' '}
                        <span className="text-muted">
                          {row.checked_in_at
                            ? new Date(row.checked_in_at).toLocaleTimeString()
                            : '—'}
                        </span>
                      </div>
                      <div className="mt-0.5">
                        Out:{' '}
                        <span className="text-muted">
                          {row.checked_out_at
                            ? new Date(row.checked_out_at).toLocaleTimeString()
                            : '—'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-subtle">
                      {row.operator_name || row.operator_email || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant={status === 'PRESENT' ? 'secondary' : 'primary'}
                          disabled={isBusy}
                          onClick={() => handleCheckIn(row)}
                        >
                          <LogIn size={13} /> In
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isBusy || status === 'CHECKED_OUT'}
                          onClick={() => handleCheckOut(row)}
                        >
                          <LogOut size={13} /> Out
                        </Button>
                        <select
                          aria-label={`Set status for ${row.display_name_snapshot}`}
                          value={status || ''}
                          disabled={isBusy}
                          onChange={(e) => handleStatusChange(row, e.target.value)}
                          className="h-9 rounded-sm border border-edge bg-surface-2 px-2 text-xs text-ink focus:border-brand-500 focus:outline-none"
                        >
                          <option value="">Set status...</option>
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default AttendancePanel
