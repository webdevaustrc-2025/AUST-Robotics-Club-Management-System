import { AlertTriangle, Clock, Eye, RefreshCw, Users } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'

const COLUMNS = [
  {
    key: 'TODO',
    title: 'To Do',
    description: 'Queued and awaiting kickoff',
    badgeVariant: 'neutral',
    accentBorder: 'border-edge',
    dotClass: 'bg-subtle',
  },
  {
    key: 'IN_PROGRESS',
    title: 'In Progress',
    description: 'Actively being executed',
    badgeVariant: 'info',
    accentBorder: 'border-info/30',
    dotClass: 'bg-info',
  },
  {
    key: 'BLOCKED',
    title: 'Blocked',
    description: 'Impediment requires action',
    badgeVariant: 'danger',
    accentBorder: 'border-danger/35',
    dotClass: 'bg-danger',
  },
  {
    key: 'DONE',
    title: 'Done',
    description: 'Completed deliverables',
    badgeVariant: 'success',
    accentBorder: 'border-brand-500/35',
    dotClass: 'bg-brand-500',
  },
]

const PRIORITY_BADGES = {
  CRITICAL: { variant: 'danger', label: 'Critical' },
  HIGH: { variant: 'warning', label: 'High' },
  MEDIUM: { variant: 'info', label: 'Medium' },
  LOW: { variant: 'neutral', label: 'Low' },
}

function initialsOf(name) {
  if (!name) return 'MB'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatDueShort(dateString) {
  if (!dateString) return null
  const target = new Date(dateString)
  const now = new Date()
  const diffDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return `${Math.abs(diffDays)}d overdue`
  if (diffDays === 0) return 'Due today'
  if (diffDays === 1) return 'Due tomorrow'
  return `${diffDays}d left`
}

/**
 * TaskBoardView — Kanban-style 4-column status board for Task 9.
 * Strictly renders TODO, IN_PROGRESS, BLOCKED, and DONE columns using AUSTRC design tokens.
 */
function TaskBoardView({ tasks = [], onInspect, onChangeStatus }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((col) => {
        const columnTasks = tasks.filter((t) => t.status === col.key)

        return (
          <section
            key={col.key}
            aria-label={`${col.title} tasks`}
            className={`flex min-h-[18rem] flex-col rounded-md border ${col.accentBorder} bg-surface-1`}
          >
            {/* Column Header */}
            <div className="flex items-center justify-between border-b border-edge-subtle px-3.5 py-3">
              <div className="flex items-center gap-2">
                <span className={`size-2 rounded-full ${col.dotClass}`} aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-ink">{col.title}</h2>
                  <p className="text-[0.6875rem] text-subtle">{col.description}</p>
                </div>
              </div>
              <Badge variant={col.badgeVariant}>{columnTasks.length}</Badge>
            </div>

            {/* Column Body */}
            <div className="flex flex-1 flex-col gap-2.5 p-3">
              {columnTasks.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-sm border border-dashed border-edge-subtle p-4 text-center">
                  <span className="font-mono text-xs text-faint">No tasks in {col.title}</span>
                </div>
              ) : (
                columnTasks.map((task) => {
                  const priority = PRIORITY_BADGES[task.priority] || PRIORITY_BADGES.MEDIUM
                  const dueLabel = formatDueShort(task.due_at)
                  const isOverdue =
                    task.status !== 'DONE' && task.due_at && new Date(task.due_at) < new Date()
                  const assignees = task.assignees || []
                  const visibleAssignees = assignees.slice(0, 3)
                  const overflow = assignees.length - visibleAssignees.length

                  return (
                    <article
                      key={task.task_id}
                      className="group flex flex-col gap-2.5 rounded-sm border border-edge bg-surface-2 p-3 transition-colors duration-fast hover:border-edge-strong hover:bg-surface-3"
                    >
                      {/* Top Metadata */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-[0.6875rem] uppercase tracking-wider text-brand-400">
                          {task.team_name}
                        </span>
                        <Badge variant={priority.variant}>{priority.label}</Badge>
                      </div>

                      {/* Title & Description */}
                      <button
                        type="button"
                        onClick={() => onInspect(task)}
                        className="text-left focus-visible:outline-none"
                      >
                        <h3 className="line-clamp-2 text-sm font-semibold text-ink transition-colors duration-fast group-hover:text-brand-300">
                          {task.task_title}
                        </h3>
                        {task.task_description && (
                          <p className="mt-1 line-clamp-2 text-xs text-muted">
                            {task.task_description}
                          </p>
                        )}
                      </button>

                      {/* Blocked Reason */}
                      {task.status === 'BLOCKED' && task.blocked_reason && (
                        <div className="flex items-start gap-1.5 rounded-sm border border-danger/30 bg-danger/10 px-2 py-1.5 text-[0.6875rem] text-danger">
                          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                          <span className="line-clamp-2">{task.blocked_reason}</span>
                        </div>
                      )}

                      {/* Footer: Assignees & Due */}
                      <div className="flex items-center justify-between gap-2 border-t border-edge-subtle pt-2">
                        {assignees.length > 0 ? (
                          <div
                            className="flex items-center gap-1"
                            title={assignees.map((a) => a.member_name).join(', ')}
                          >
                            <div className="flex -space-x-1.5 overflow-hidden">
                              {visibleAssignees.map((a) => (
                                <span
                                  key={a.task_assignee_id}
                                  className="grid size-6 place-items-center rounded-full border border-surface-2 bg-linear-135 from-brand-500 to-brand-700 font-display text-[0.5625rem] font-bold text-[#04170c]"
                                >
                                  {initialsOf(a.member_name)}
                                </span>
                              ))}
                            </div>
                            {overflow > 0 && (
                              <span className="font-mono text-[0.625rem] text-subtle">
                                +{overflow}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono text-[0.6875rem] text-faint">
                            <Users size={11} />
                            Unassigned
                          </span>
                        )}

                        {dueLabel ? (
                          <span
                            className={`inline-flex items-center gap-1 font-mono text-[0.6875rem] ${
                              isOverdue ? 'font-semibold text-danger' : 'text-subtle'
                            }`}
                          >
                            <Clock size={11} />
                            {dueLabel}
                          </span>
                        ) : (
                          <span className="font-mono text-[0.625rem] text-faint">No due</span>
                        )}
                      </div>

                      {/* Card Quick Actions */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onChangeStatus(task)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-sm border border-edge bg-surface-1 px-2 py-1 text-[0.6875rem] font-medium text-brand-400 transition-colors duration-fast hover:border-brand-500 hover:text-brand-300"
                        >
                          <RefreshCw size={11} />
                          Status
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspect(task)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-sm border border-edge bg-surface-1 px-2 py-1 text-[0.6875rem] text-ink transition-colors duration-fast hover:border-brand-500 hover:text-brand-300"
                        >
                          <Eye size={11} />
                          Inspect
                        </button>
                      </div>
                    </article>
                  )
                })
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}

export default TaskBoardView
