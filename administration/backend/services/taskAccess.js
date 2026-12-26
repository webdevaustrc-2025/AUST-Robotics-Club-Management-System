/**
 * taskAccess.js — Task Access Context & Authorization
 *
 * Provides:
 * 1. Shared active-membership Prisma filter and pure boundary evaluator.
 * 2. Prisma reader for active user memberships.
 * 3. H2 acting membership resolver.
 * 4. H10 assignment authority assertion.
 * 5. Pure task permission and ownership evaluators.
 */

import { AppError } from '../utils/pgErrors.js'
import { ERROR_CODES, TASK_PERMISSIONS } from '../constants/taskConstants.js'

/**
 * Returns UTC midnight Date representing the date-only boundary for `ended_at >= CURRENT_DATE`.
 */
function getDateOnlyUtc(referenceDate = new Date()) {
  const d = new Date(referenceDate)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

/**
 * Single canonical Prisma `where` filter for active panel memberships.
 * Boundary: status = 'ACTIVE' AND (ended_at IS NULL OR ended_at >= CURRENT_DATE).
 */
export function getActiveMembershipWhere(referenceDate = new Date()) {
  const todayUtc = getDateOnlyUtc(referenceDate)
  return {
    status: 'ACTIVE',
    OR: [{ ended_at: null }, { ended_at: { gte: todayUtc } }],
  }
}

/**
 * Pure boundary checker for active membership status.
 */
export function isMembershipActive(membership, referenceDate = new Date()) {
  if (!membership || membership.status !== 'ACTIVE') return false
  if (!membership.ended_at) return true

  const ref = getDateOnlyUtc(referenceDate)
  const ended = getDateOnlyUtc(membership.ended_at)

  return ended.getTime() >= ref.getTime()
}

/**
 * Reads all active memberships for a user in a given panel term via Prisma ORM.
 */
export async function findActiveMembershipsForUser(db, userId, panelTermId) {
  const rows = await db.adm_panel_memberships.findMany({
    where: {
      panel_term_id: BigInt(panelTermId),
      ...getActiveMembershipWhere(),
      member: {
        user_id: BigInt(userId),
      },
    },
    select: {
      panel_membership_id: true,
      panel_term_id: true,
      member_id: true,
      position_id: true,
      team_id: true,
      position: {
        select: {
          hierarchy_level: true,
          can_assign_tasks: true,
          position_name: true,
          position_key: true,
        },
      },
      member: {
        select: {
          member_name: true,
        },
      },
    },
    orderBy: [
      { position: { hierarchy_level: 'desc' } },
      { panel_membership_id: 'asc' },
    ],
  })

  return rows.map((row) => ({
    panel_membership_id: Number(row.panel_membership_id),
    panel_term_id: Number(row.panel_term_id),
    member_id: Number(row.member_id),
    position_id: Number(row.position_id),
    team_id: row.team_id !== null && row.team_id !== undefined ? Number(row.team_id) : null,
    rank: Number(row.position?.hierarchy_level) || 0,
    can_assign_tasks: Boolean(row.position?.can_assign_tasks),
    position_name: row.position?.position_name,
    position_key: row.position?.position_key,
    member_name: row.member?.member_name,
  }))
}

/**
 * Rule H2: Resolves the acting membership from a user's active memberships.
 * Highest rank wins (larger number = higher rank).
 * Ties are broken by lowest panel_membership_id.
 * Returns null if memberships list is empty.
 */
export function resolveActingMembership(memberships) {
  if (!Array.isArray(memberships) || memberships.length === 0) {
    return null
  }

  return [...memberships].sort((a, b) => {
    const rankDiff = (Number(b.rank) || 0) - (Number(a.rank) || 0)
    if (rankDiff !== 0) return rankDiff
    return (Number(a.panel_membership_id) || 0) - (Number(b.panel_membership_id) || 0)
  })[0]
}

/**
 * Asserts that the acting membership has task assignment authority.
 * Checks H10 (can_assign_tasks === true) and rank > 0.
 */
export function assertCanAssignTasks(actingMembership) {
  if (!actingMembership) {
    throw new AppError('Active panel membership required to manage tasks in this term', {
      status: 403,
      code: ERROR_CODES.NO_ACTIVE_MEMBERSHIP,
    })
  }

  if (actingMembership.can_assign_tasks !== true) {
    throw new AppError('Position does not have authority to assign tasks', {
      status: 403,
      code: ERROR_CODES.CANNOT_ASSIGN_TASKS,
    })
  }

  if (Number(actingMembership.rank) <= 0) {
    throw new AppError('Acting position is not ranked in the task hierarchy', {
      status: 403,
      code: ERROR_CODES.POSITION_NOT_IN_HIERARCHY,
    })
  }

  return true
}

// =========================================================================
// Pure Permission & Ownership Helpers
// =========================================================================

export function canViewAll(perms = []) {
  const p = Array.isArray(perms) ? perms : []
  return p.includes(TASK_PERMISSIONS.VIEW_ALL) || p.includes(TASK_PERMISSIONS.MANAGE)
}

export function canManage(perms = []) {
  const p = Array.isArray(perms) ? perms : []
  return p.includes(TASK_PERMISSIONS.MANAGE)
}

export function canViewTask({ task, actorMembershipIds = [], perms = [] }) {
  if (!task) return false
  if (canViewAll(perms)) return true

  const memIds = (actorMembershipIds || []).map(Number)
  const isAssigner = memIds.includes(Number(task.assigner_membership_id))

  const assigneeIds = (task.assignees || []).map((a) => Number(a.panel_membership_id))
  const isAssignee = memIds.some((id) => assigneeIds.includes(id))

  return isAssigner || isAssignee
}

export function canMutateTask({ task, actorMembershipIds = [], perms = [] }) {
  if (!task) return false
  if (canManage(perms)) return true

  const memIds = (actorMembershipIds || []).map(Number)
  return memIds.includes(Number(task.assigner_membership_id))
}

export function canTransition({ task, actorMembershipIds = [], perms = [] }) {
  if (!task) return false
  if (canManage(perms)) return true

  const memIds = (actorMembershipIds || []).map(Number)
  const isAssigner = memIds.includes(Number(task.assigner_membership_id))

  const assigneeIds = (task.assignees || []).map((a) => Number(a.panel_membership_id))
  const isAssignee = memIds.some((id) => assigneeIds.includes(id))

  return isAssigner || isAssignee
}
