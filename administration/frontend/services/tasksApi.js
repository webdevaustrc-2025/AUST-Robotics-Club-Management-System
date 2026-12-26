/**
 * tasksApi.js — Task Management Database API Service
 *
 * Interacts with backend REST endpoints to operate full CRUD and assignment workflows
 * against the Neon PostgreSQL database via Prisma ORM.
 */

import apiClient from '../../../shared-features/frontend/services/apiClient.js'

function buildQuery(params = {}) {
  const parts = []
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== 'ALL' && val !== '') {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(val)}`)
    }
  }
  return parts.length > 0 ? `?${parts.join('&')}` : ''
}

/**
 * List tasks from the database with filtering and search
 */
export async function listTasks(filters = {}) {
  const query = buildQuery({
    team_id: filters.team_id,
    status: filters.status,
    priority: filters.priority,
    search: filters.search,
    panel_term_id: filters.panel_term_id,
    limit: filters.limit || 100,
    offset: filters.offset || 0,
  })
  const res = await apiClient.get(`/administration/tasks${query}`)
  return res?.data || []
}

/**
 * Get a single task by ID from the database with assignees
 */
export async function getTask(taskId) {
  const res = await apiClient.get(`/administration/tasks/${taskId}`)
  return res?.data
}

/**
 * Create a new task in the database with optional assignees
 */
export async function createTask(payload) {
  if (!payload.panel_term_id) {
    throw new Error('An active panel term is required to create a task.')
  }

  const body = {
    panel_term_id: Number(payload.panel_term_id),
    team_id: Number(payload.team_id),
    task_title: payload.task_title.trim(),
    task_description: payload.task_description ? payload.task_description.trim() : null,
    priority: payload.priority || 'MEDIUM',
    due_at: payload.due_at ? new Date(payload.due_at).toISOString() : null,
    panel_membership_ids: Array.isArray(payload.panel_membership_ids)
      ? payload.panel_membership_ids.map(Number)
      : [],
  }

  const res = await apiClient.post('/administration/tasks', body)
  return res?.data
}

/**
 * Update an existing task in the database
 */
export async function updateTask(taskId, fields) {
  const body = {}
  if (fields.task_title !== undefined) body.task_title = fields.task_title.trim()
  if (fields.task_description !== undefined) body.task_description = fields.task_description?.trim() || null
  if (fields.priority !== undefined) body.priority = fields.priority
  if (fields.team_id !== undefined) body.team_id = Number(fields.team_id)
  if (fields.due_at !== undefined) body.due_at = fields.due_at ? new Date(fields.due_at).toISOString() : null

  const res = await apiClient.patch(`/administration/tasks/${taskId}`, body)
  return res?.data
}

/**
 * Delete a task from the database
 */
export async function deleteTask(taskId) {
  await apiClient.delete(`/administration/tasks/${taskId}`)
  return true
}

/**
 * Assign one or more panel members to a task
 */
export async function assignMembers(taskId, panelMembershipIds = []) {
  await apiClient.post(`/administration/tasks/${taskId}/assignees`, {
    panel_membership_ids: panelMembershipIds.map(Number),
  })
  return getTask(taskId)
}

/**
 * Unassign a panel member from a task
 */
export async function unassignMember(taskId, panelMembershipId) {
  await apiClient.delete(`/administration/tasks/${taskId}/assignees/${panelMembershipId}`)
  return getTask(taskId)
}

/**
 * Transition task status in the database
 */
export async function transitionTaskStatus(taskId, { to_status, reason = '' }) {
  const res = await apiClient.patch(`/administration/tasks/${taskId}/status`, {
    to_status,
    reason: reason ? reason.trim() : null,
  })
  return {
    task: res?.data?.task,
    history: res?.data?.history,
  }
}

/**
 * List status transition history for a task
 */
export async function listTaskStatusHistory(taskId) {
  const res = await apiClient.get(`/administration/tasks/${taskId}/history`)
  return res?.data || []
}

/**
 * List eligible active panel members for assignment
 */
export async function listEligibleAssignees(filters = {}) {
  if (!filters.panel_term_id) {
    return []
  }

  const query = buildQuery({
    panel_term_id: filters.panel_term_id,
    team_id: filters.team_id,
  })
  const res = await apiClient.get(`/administration/tasks/eligible-assignees${query}`)
  return res?.data || []
}

/**
 * List active AUSTRC teams from the database
 */
export async function listTeams() {
  const res = await apiClient.get('/administration/teams')
  return res?.data || []
}

/**
 * List panel terms from the database
 */
export async function listPanelTerms() {
  const res = await apiClient.get('/administration/panel-terms')
  return res?.data || []
}
