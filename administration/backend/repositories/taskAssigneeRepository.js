/**
 * taskAssigneeRepository.js — Task Assignees Database Access (Prisma ORM)
 */

import { getActiveMembershipWhere, isMembershipActive } from '../services/taskAccess.js'
import { toInt } from '../utils/mappers.js'

const ASSIGNEE_INCLUDE = {
  panel_membership: {
    select: {
      team_id: true,
      member: {
        select: {
          member_id: true,
          member_name: true,
          member_code: true,
        },
      },
      position: {
        select: {
          position_id: true,
          position_name: true,
        },
      },
      team: {
        select: {
          team_name: true,
        },
      },
    },
  },
}

function flattenAssigneeRow(a) {
  return {
    task_assignee_id: a.task_assignee_id,
    task_id: a.task_id,
    panel_membership_id: a.panel_membership_id,
    assigned_by_user_id: a.assigned_by_user_id,
    assigned_at: a.assigned_at,
    status: a.status,
    member_id: a.panel_membership?.member?.member_id,
    member_name: a.panel_membership?.member?.member_name,
    student_id: a.panel_membership?.member?.member_code,
    position_id: a.panel_membership?.position?.position_id,
    position_title: a.panel_membership?.position?.position_name,
    team_id: a.panel_membership?.team_id,
    team_name: a.panel_membership?.team?.team_name ?? null,
  }
}

export async function findEligibleMemberships(db, { panel_term_id, team_id } = {}) {
  const where = {
    panel_term_id: BigInt(panel_term_id),
    ...getActiveMembershipWhere(),
  }

  if (team_id !== undefined && team_id !== null) {
    where.team_id = BigInt(team_id)
  }

  const rows = await db.adm_panel_memberships.findMany({
    where,
    select: {
      panel_membership_id: true,
      panel_term_id: true,
      member_id: true,
      position_id: true,
      team_id: true,
      status: true,
      member: {
        select: {
          member_name: true,
          member_code: true,
        },
      },
      position: {
        select: {
          hierarchy_level: true,
          position_name: true,
        },
      },
      team: {
        select: {
          team_name: true,
        },
      },
    },
    orderBy: [
      { position: { hierarchy_level: 'desc' } },
      { member: { member_name: 'asc' } },
      { panel_membership_id: 'asc' },
    ],
  })

  return rows.map((r) => ({
    panel_membership_id: toInt(r.panel_membership_id),
    panel_term_id: toInt(r.panel_term_id),
    member_id: toInt(r.member_id),
    position_id: toInt(r.position_id),
    team_id: toInt(r.team_id),
    rank: toInt(r.position?.hierarchy_level) || 0,
    member_name: r.member?.member_name,
    student_id: r.member?.member_code ?? null,
    position_title: r.position?.position_name,
    team_name: r.team?.team_name ?? null,
    status: r.status,
  }))
}

export async function loadTargetsForAssignment(db, panelTermId, panelMembershipIds = []) {
  if (panelMembershipIds.length === 0) return []

  const rows = await db.adm_panel_memberships.findMany({
    where: {
      panel_membership_id: {
        in: panelMembershipIds.map((id) => BigInt(id)),
      },
    },
    select: {
      panel_membership_id: true,
      panel_term_id: true,
      member_id: true,
      status: true,
      ended_at: true,
      position: {
        select: {
          hierarchy_level: true,
        },
      },
    },
  })

  return rows.map((r) => ({
    panel_membership_id: toInt(r.panel_membership_id),
    panel_term_id: toInt(r.panel_term_id),
    member_id: toInt(r.member_id),
    rank: toInt(r.position?.hierarchy_level) || 0,
    status: r.status,
    ended_at: r.ended_at,
    is_active: Boolean(isMembershipActive(r) && Number(r.panel_term_id) === Number(panelTermId)),
  }))
}

export async function findAssigneesForTask(db, taskId) {
  const rows = await db.adm_task_assignees.findMany({
    where: { task_id: BigInt(taskId) },
    include: ASSIGNEE_INCLUDE,
    orderBy: [{ assigned_at: 'asc' }, { task_assignee_id: 'asc' }],
  })
  return rows.map(flattenAssigneeRow)
}

export async function findAssigneesForTasks(db, taskIds = []) {
  if (taskIds.length === 0) return new Map()

  const rows = await db.adm_task_assignees.findMany({
    where: {
      task_id: { in: taskIds.map((id) => BigInt(id)) },
    },
    include: ASSIGNEE_INCLUDE,
    orderBy: [{ assigned_at: 'asc' }, { task_assignee_id: 'asc' }],
  })

  const map = new Map()
  for (const row of rows) {
    const tid = toInt(row.task_id)
    if (!map.has(tid)) {
      map.set(tid, [])
    }
    map.get(tid).push(flattenAssigneeRow(row))
  }
  return map
}

export async function addAssignees(db, taskId, panelMembershipIds = [], assignedByUserId = null) {
  if (panelMembershipIds.length === 0) return []

  const tid = BigInt(taskId)
  const actorUid =
    assignedByUserId !== null && assignedByUserId !== undefined ? BigInt(assignedByUserId) : null

  return db.adm_task_assignees.createMany({
    data: panelMembershipIds.map((membershipId) => ({
      task_id: tid,
      panel_membership_id: BigInt(membershipId),
      assigned_by_user_id: actorUid,
      status: 'ASSIGNED',
    })),
    skipDuplicates: true,
  })
}

export async function removeAssignee(db, taskId, panelMembershipId) {
  try {
    return await db.adm_task_assignees.delete({
      where: {
        task_id_panel_membership_id: {
          task_id: BigInt(taskId),
          panel_membership_id: BigInt(panelMembershipId),
        },
      },
    })
  } catch (err) {
    if (err?.code === 'P2025') return null
    throw err
  }
}

/**
 * Returns all panel_membership_ids for a user across all terms.
 * Used by the service layer to determine task visibility.
 */
export async function findMembershipIdsForUser(db, userId) {
  const rows = await db.adm_panel_memberships.findMany({
    where: {
      member: {
        user_id: BigInt(userId),
      },
    },
    select: {
      panel_membership_id: true,
    },
  })
  return rows.map((r) => Number(r.panel_membership_id))
}
