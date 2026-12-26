import { useCallback, useEffect, useState } from 'react'
import { RotateCcw, Shield, UserMinus, UserPlus, Users } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import eventOperationsService from '../services/eventOperationsService.js'

const INPUT_CLASS =
  'w-full rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-faint transition duration-fast ease-standard focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/70'

function AssignStaffModal({ isOpen, users, roles, onClose, onAssign }) {
  const [userId, setUserId] = useState('')
  const [roleId, setRoleId] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const missingData = users.length === 0 || roles.length === 0

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!userId || !roleId) {
      setError('Please select both a user and a role.')
      return
    }
    setSaving(true)
    try {
      await onAssign({ user_id: Number(userId), role_id: Number(roleId) })
      onClose()
    } catch (err) {
      setError(err.message || 'Unable to assign staff member.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal isOpen={isOpen} title="Assign Event Staff" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {missingData && (
          <div className="rounded-sm border border-warning/35 bg-warning/10 p-3 text-xs text-warning">
            {users.length === 0 && roles.length === 0
              ? 'No users or roles found yet in core_users and core_roles. Seed Shared/Core users and roles first.'
              : users.length === 0
                ? 'No users found in core_users yet.'
                : 'No active roles found in core_roles yet.'}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-sm border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="assign-staff-user" className="mb-1 block text-xs font-medium text-muted">
            User <span className="text-danger">*</span>
          </label>
          <select
            id="assign-staff-user"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            disabled={users.length === 0}
            className={INPUT_CLASS}
          >
            <option value="">Select user...</option>
            {users.map((u) => (
              <option key={u.user_id} value={u.user_id}>
                {u.full_name ? `${u.full_name} (${u.email})` : u.email}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="assign-staff-role" className="mb-1 block text-xs font-medium text-muted">
            Role <span className="text-danger">*</span>
          </label>
          <select
            id="assign-staff-role"
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            disabled={roles.length === 0}
            className={INPUT_CLASS}
          >
            <option value="">Select role...</option>
            {roles.map((r) => (
              <option key={r.role_id} value={r.role_id}>
                {r.role_name} ({r.module_scope})
              </option>
            ))}
          </select>
        </div>

        <p className="text-xs text-subtle">
          Uses the central <code className="font-mono">core_users</code> and{' '}
          <code className="font-mono">core_roles</code> tables mapped via{' '}
          <code className="font-mono">evt_event_staff</code>.
        </p>

        <div className="flex items-center justify-end gap-3 border-t border-edge-subtle pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} disabled={missingData}>
            Assign Staff
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function StaffAssignmentPanel({ eventId, onStaffChange }) {
  const [staff, setStaff] = useState([])
  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])
  const [filter, setFilter] = useState('ACTIVE') // 'ACTIVE' | 'REMOVED' | 'ALL'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [assignOpen, setAssignOpen] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const refresh = useCallback(async () => {
    try {
      const [staffRes, optRes] = await Promise.all([
        eventOperationsService.listStaff(eventId),
        eventOperationsService.getStaffOptions(eventId),
      ])
      const list = staffRes.staff || []
      setStaff(list)
      setUsers(optRes.users || [])
      setRoles(optRes.roles || [])
      onStaffChange?.(list.filter((s) => s.status === 'ACTIVE').length)
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load event staff.')
    } finally {
      setLoading(false)
    }
  }, [eventId, onStaffChange])

  useEffect(() => {
    let active = true
    async function init() {
      try {
        const [staffRes, optRes] = await Promise.all([
          eventOperationsService.listStaff(eventId),
          eventOperationsService.getStaffOptions(eventId),
        ])
        if (!active) return
        const list = staffRes.staff || []
        setStaff(list)
        setUsers(optRes.users || [])
        setRoles(optRes.roles || [])
        onStaffChange?.(list.filter((s) => s.status === 'ACTIVE').length)
        setError('')
      } catch (err) {
        if (active) setError(err.message || 'Unable to load event staff.')
      } finally {
        if (active) setLoading(false)
      }
    }
    init()
    return () => {
      active = false
    }
  }, [eventId, onStaffChange])

  const showToast = (type, message) => {
    setFeedback({ type, message })
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 4000)
  }

  const handleAssign = async (payload) => {
    await eventOperationsService.assignStaff(eventId, payload)
    showToast('success', 'Staff member assigned to this event.')
    await refresh()
  }

  const handleStatusChange = async (member, nextStatus) => {
    setBusyId(member.event_staff_id)
    try {
      await eventOperationsService.setStaffStatus(eventId, member.event_staff_id, nextStatus)
      showToast(
        'success',
        nextStatus === 'REMOVED'
          ? `${member.full_name || member.email} removed from active staff.`
          : `${member.full_name || member.email} reactivated.`,
      )
      await refresh()
    } catch (err) {
      showToast('danger', err.message || 'Unable to update staff status.')
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return <Loader label="Loading event staff" />
  }

  const activeCount = staff.filter((s) => s.status === 'ACTIVE').length
  const removedCount = staff.filter((s) => s.status === 'REMOVED').length
  const visibleStaff = filter === 'ALL' ? staff : staff.filter((s) => s.status === filter)

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-lg border border-edge bg-surface-1 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-sm border border-edge bg-surface-2 p-1">
            {[
              { id: 'ACTIVE', label: `Active (${activeCount})` },
              { id: 'REMOVED', label: `Removed (${removedCount})` },
              { id: 'ALL', label: `All (${staff.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-sm px-3 py-1.5 text-xs font-medium transition duration-fast ease-standard ${
                  filter === item.id
                    ? 'bg-brand-500/20 text-brand-300'
                    : 'text-subtle hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <Button size="sm" onClick={() => setAssignOpen(true)}>
          <UserPlus size={15} /> Assign Staff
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

      {visibleStaff.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-14 text-center">
          <div className="mb-3 grid size-12 place-items-center rounded-md border border-edge bg-surface-2 text-brand-400">
            <Users size={22} />
          </div>
          <h3 className="font-display text-lg font-semibold text-ink">
            {filter === 'REMOVED' ? 'No removed staff records' : 'No staff assigned yet'}
          </h3>
          <p className="mt-1 max-w-md text-sm text-subtle">
            Assign authorized users and roles to this event using{' '}
            <code className="font-mono">evt_event_staff</code>. History is preserved when staff are
            removed.
          </p>
          {filter !== 'REMOVED' && (
            <Button className="mt-5" onClick={() => setAssignOpen(true)}>
              <UserPlus size={15} /> Assign First Staff Member
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleStaff.map((member) => {
            const isActive = member.status === 'ACTIVE'
            const isBusy = busyId === member.event_staff_id
            return (
              <div
                key={member.event_staff_id}
                className={`flex flex-col gap-4 rounded-lg border p-4 transition duration-fast ease-standard sm:flex-row sm:items-center sm:justify-between ${
                  isActive
                    ? 'border-edge bg-surface-1 hover:border-edge-strong'
                    : 'border-edge-subtle bg-surface-1/50 opacity-80'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium text-ink">{member.full_name || member.email}</h3>
                    <Badge variant={isActive ? 'success' : 'neutral'} dot={isActive}>
                      {member.status}
                    </Badge>
                    <Badge variant="info">
                      <Shield size={11} /> {member.role_name}
                    </Badge>
                  </div>
                  <p className="text-xs text-subtle">
                    {member.email} • Assigned {new Date(member.assigned_at).toLocaleString()}
                    {member.removed_at
                      ? ` • Removed ${new Date(member.removed_at).toLocaleString()}`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-start">
                  {isActive ? (
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleStatusChange(member, 'REMOVED')}
                    >
                      <UserMinus size={14} /> Remove
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleStatusChange(member, 'ACTIVE')}
                    >
                      <RotateCcw size={14} /> Reactivate
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {assignOpen && (
        <AssignStaffModal
          isOpen={assignOpen}
          users={users}
          roles={roles}
          onClose={() => setAssignOpen(false)}
          onAssign={handleAssign}
        />
      )}
    </div>
  )
}

export default StaffAssignmentPanel
