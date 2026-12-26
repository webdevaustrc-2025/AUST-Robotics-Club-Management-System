/**
 * taskStatusHistoryRepository.js — Task Status History Repository (Prisma ORM)
 *
 * Manages insert-only status history auditing.
 */

import { toInt } from '../utils/mappers.js'

export async function create(
  db,
  { task_id, from_status = null, to_status, changed_by_user_id = null, reason = null }
) {
  return db.adm_task_status_history.create({
    data: {
      task_id: BigInt(task_id),
      from_status,
      to_status,
      changed_by_user_id:
        changed_by_user_id !== null && changed_by_user_id !== undefined
          ? BigInt(changed_by_user_id)
          : null,
      reason,
    },
    select: {
      task_status_history_id: true,
      task_id: true,
      from_status: true,
      to_status: true,
      changed_by_user_id: true,
      reason: true,
      created_at: true,
    },
  })
}

export async function findByTaskId(db, taskId) {
  const rows = await db.adm_task_status_history.findMany({
    where: { task_id: BigInt(taskId) },
    select: {
      task_status_history_id: true,
      task_id: true,
      from_status: true,
      to_status: true,
      changed_by_user_id: true,
      reason: true,
      created_at: true,
      changed_by_user: {
        select: {
          profile: { select: { full_name: true } },
          member: { select: { member_name: true } },
        },
      },
    },
    orderBy: [{ created_at: 'asc' }, { task_status_history_id: 'asc' }],
  })

  return rows.map((r) => ({
    task_status_history_id: toInt(r.task_status_history_id),
    task_id: toInt(r.task_id),
    from_status: r.from_status,
    to_status: r.to_status,
    changed_by_user_id: toInt(r.changed_by_user_id),
    changed_by_user_name:
      r.changed_by_user?.profile?.full_name ?? r.changed_by_user?.member?.member_name ?? null,
    reason: r.reason,
    created_at: r.created_at,
  }))
}
