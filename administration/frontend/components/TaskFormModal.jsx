import { useState } from 'react'
import { AlertCircle, Info } from 'lucide-react'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import AssigneeSelector from './AssigneeSelector.jsx'

const PRIORITIES = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
]

function getInitialFormData(initialData, teams, panelTerms, activePanelTermId) {
  const activeTerm =
    panelTerms.find((t) => Number(t.panel_term_id) === Number(activePanelTermId)) ||
    panelTerms.find((t) => t.status === 'ACTIVE' && (t.active_membership_count || 0) > 0) ||
    panelTerms.find((t) => t.status === 'ACTIVE') ||
    panelTerms[0]

  if (initialData) {
    let formattedDue = ''
    if (initialData.due_at) {
      try {
        const d = new Date(initialData.due_at)
        formattedDue = d.toISOString().slice(0, 16)
      } catch {
        formattedDue = ''
      }
    }

    return {
      task_title: initialData.task_title || '',
      task_description: initialData.task_description || '',
      team_id: String(initialData.team_id || ''),
      priority: initialData.priority || 'MEDIUM',
      due_at: formattedDue,
      panel_term_id: String(initialData.panel_term_id || activeTerm?.panel_term_id || ''),
      panel_membership_ids: initialData.assignees
        ? initialData.assignees.map((a) => String(a.panel_membership_id))
        : [],
    }
  }

  return {
    task_title: '',
    task_description: '',
    team_id: teams[0]?.team_id ? String(teams[0].team_id) : '',
    priority: 'MEDIUM',
    due_at: '',
    panel_term_id: activeTerm?.panel_term_id ? String(activeTerm.panel_term_id) : '',
    panel_membership_ids: [],
  }
}

function TaskFormContent({
  initialData,
  teams,
  panelTerms,
  activePanelTermId,
  eligibleMembers,
  canAssign,
  eligibilityError,
  onSubmit,
  onClose,
}) {
  const isEditing = Boolean(initialData?.task_id)
  const [formData, setFormData] = useState(() =>
    getInitialFormData(initialData, teams, panelTerms, activePanelTermId)
  )
  const [errors, setErrors] = useState({})
  const [rejectionReasons, setRejectionReasons] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const validate = () => {
    const errs = {}
    if (!formData.task_title.trim()) {
      errs.task_title = 'Task title is required.'
    } else if (formData.task_title.trim().length > 255) {
      errs.task_title = 'Task title cannot exceed 255 characters.'
    }

    if (!formData.team_id) {
      errs.team_id = 'Please select a team.'
    }

    if (!isEditing && !formData.panel_term_id) {
      errs.panel_term_id = 'No active panel term available.'
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    setSubmitting(true)
    setRejectionReasons(null)
    try {
      const payload = {
        task_title: formData.task_title.trim(),
        task_description: formData.task_description.trim() || null,
        team_id: formData.team_id,
        priority: formData.priority,
        due_at: formData.due_at ? new Date(formData.due_at).toISOString() : null,
      }

      if (!isEditing) {
        payload.panel_term_id = formData.panel_term_id
        payload.panel_membership_ids = formData.panel_membership_ids
      }

      await onSubmit(payload)
      onClose()
    } catch (err) {
      setErrors({ form: err.message || 'Failed to save task.' })
      if (err.details) {
        setRejectionReasons(err.details)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {errors.form && (
        <div className="flex items-start gap-2 rounded-sm border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{errors.form}</span>
        </div>
      )}

      {/* Task Title */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="task_title"
          className="font-mono text-xs uppercase tracking-[0.1em] text-subtle"
        >
          Task Title <span className="text-danger">*</span>
        </label>
        <input
          id="task_title"
          type="text"
          required
          maxLength={255}
          value={formData.task_title}
          onChange={(e) => setFormData({ ...formData, task_title: e.target.value })}
          placeholder="e.g. Calibrate Arena Sensors & Gates"
          className="rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-subtle transition-colors focus:border-brand-500 focus:outline-none"
        />
        {errors.task_title && (
          <span className="text-xs text-danger">{errors.task_title}</span>
        )}
      </div>

      {/* Team & Priority Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Team */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="team_id"
            className="font-mono text-xs uppercase tracking-[0.1em] text-subtle"
          >
            Responsible Team <span className="text-danger">*</span>
          </label>
          <select
            id="team_id"
            value={formData.team_id}
            onChange={(e) => setFormData({ ...formData, team_id: e.target.value })}
            className="rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink transition-colors focus:border-brand-500 focus:outline-none"
          >
            <option value="" disabled>
              Select team...
            </option>
            {teams.map((t) => (
              <option key={t.team_id} value={t.team_id} className="bg-surface-2 text-ink">
                {t.team_name}
              </option>
            ))}
          </select>
          {errors.team_id && <span className="text-xs text-danger">{errors.team_id}</span>}
        </div>

        {/* Priority */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="priority"
            className="font-mono text-xs uppercase tracking-[0.1em] text-subtle"
          >
            Priority
          </label>
          <select
            id="priority"
            value={formData.priority}
            onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
            className="rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink transition-colors focus:border-brand-500 focus:outline-none"
          >
            {PRIORITIES.map((p) => (
              <option key={p.value} value={p.value} className="bg-surface-2 text-ink">
                {p.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Due Date */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="due_at"
          className="font-mono text-xs uppercase tracking-[0.1em] text-subtle"
        >
          Target Due Date
        </label>
        <input
          id="due_at"
          type="datetime-local"
          value={formData.due_at}
          onChange={(e) => setFormData({ ...formData, due_at: e.target.value })}
          className="rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink transition-colors focus:border-brand-500 focus:outline-none [color-scheme:dark]"
        />
      </div>

      {/* Task Description */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="task_description"
          className="font-mono text-xs uppercase tracking-[0.1em] text-subtle"
        >
          Specification / Work Scope
        </label>
        <textarea
          id="task_description"
          rows={3}
          value={formData.task_description}
          onChange={(e) => setFormData({ ...formData, task_description: e.target.value })}
          placeholder="Detailed scope, expected deliverables, references, or instructions..."
          className="rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-subtle transition-colors focus:border-brand-500 focus:outline-none resize-none"
        />
      </div>

      {/* Multi-Assignee Selection (Create mode only; Edit mode manages assignees in Detail view) */}
      <div className="border-t border-edge-subtle pt-3">
        {isEditing ? (
          <div className="flex items-start gap-2 rounded-sm border border-edge-subtle bg-surface-1 p-3 text-xs text-subtle">
            <Info size={14} className="mt-0.5 shrink-0 text-brand-400" />
            <span>
              To add or remove assigned panel members, use the <strong className="text-ink">Assigned Panel Members</strong> controls in the Task Detail view.
            </span>
          </div>
        ) : !canAssign ? (
          <div className="flex items-start gap-2 rounded-sm border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{eligibilityError || 'Your active panel role cannot assign tasks in this term.'}</span>
          </div>
        ) : (
          <AssigneeSelector
            selectedIds={formData.panel_membership_ids}
            onChange={(ids) => {
              setFormData({ ...formData, panel_membership_ids: ids })
              if (rejectionReasons) setRejectionReasons(null)
            }}
            eligibleMembers={eligibleMembers}
            teamId={formData.team_id}
            rejectionReasons={rejectionReasons}
          />
        )}
        {errors.panel_term_id && (
          <span className="mt-1 block text-xs text-danger">{errors.panel_term_id}</span>
        )}
      </div>

      {/* Modal Actions */}
      <div className="mt-2 flex items-center justify-end gap-3 border-t border-edge-subtle pt-4">
        <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" loading={submitting}>
          {isEditing ? 'Save Changes' : 'Create Task'}
        </Button>
      </div>
    </form>
  )
}

function TaskFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  teams = [],
  panelTerms = [],
  activePanelTermId = null,
  eligibleMembers = [],
  canAssign = true,
  eligibilityError = null,
}) {
  if (!isOpen) return null

  const isEditing = Boolean(initialData?.task_id)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Task Specification' : 'Create New Administration Task'}
    >
      <TaskFormContent
        key={initialData?.task_id || 'new-task'}
        initialData={initialData}
        teams={teams}
        panelTerms={panelTerms}
        activePanelTermId={activePanelTermId}
        eligibleMembers={eligibleMembers}
        canAssign={canAssign}
        eligibilityError={eligibilityError}
        onSubmit={onSubmit}
        onClose={onClose}
      />
    </Modal>
  )
}

export default TaskFormModal
