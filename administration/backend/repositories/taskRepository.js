/**
 * taskRepository.js — Task Database Operations (Prisma ORM)
 */

function flattenTaskRow(row) {
  if (!row) return null
  return {
    task_id: row.task_id,
    panel_term_id: row.panel_term_id,
    team_id: row.team_id,
    assigner_membership_id: row.assigner_membership_id,
    task_title: row.task_title,
    task_description: row.task_description,
    priority: row.priority,
    status: row.status,
    due_at: row.due_at,
    blocked_reason: row.blocked_reason,
    completed_at: row.completed_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    team_name: row.team?.team_name,
    assigner_name: row.assigner_membership?.member?.member_name,
    assigner_position: row.assigner_membership?.position?.position_name,
  }
}

const TASK_DETAIL_INCLUDE = {
  team: {
    select: { team_name: true },
  },
  assigner_membership: {
    select: {
      member: { select: { member_name: true } },
      position: { select: { position_name: true } },
    },
  },
}

export async function create(
  db,
  { panel_term_id, team_id, assigner_membership_id, task_title, task_description = null, priority = 'MEDIUM', due_at = null }
) {
  return db.adm_tasks.create({
    data: {
      panel_term_id: BigInt(panel_term_id),
      team_id: BigInt(team_id),
      assigner_membership_id: BigInt(assigner_membership_id),
      task_title,
      task_description,
      priority,
      status: 'TODO',
      due_at: due_at ? new Date(due_at) : null,
    },
  })
}

export async function findById(db, taskId) {
  const row = await db.adm_tasks.findUnique({
    where: { task_id: BigInt(taskId) },
    include: TASK_DETAIL_INCLUDE,
  })
  return flattenTaskRow(row)
}

export async function findByIdForUpdate(db, taskId) {
  return db.adm_tasks.findUnique({
    where: { task_id: BigInt(taskId) },
    select: {
      task_id: true,
      status: true,
      assigner_membership_id: true,
      panel_term_id: true,
      team_id: true,
    },
  })
}

export async function findAll(db, { filters = {}, visibility = {}, limit = 100, offset = 0 } = {}) {
  const andClauses = []

  // Visibility: if not canViewAll, user only sees tasks they assigned or are assigned to
  if (!visibility.canViewAll) {
    const memIds = (visibility.actorMembershipIds || []).map((id) => BigInt(id))
    if (memIds.length === 0) {
      return { tasks: [], total: 0 }
    }
    andClauses.push({
      OR: [
        { assigner_membership_id: { in: memIds } },
        { assignees: { some: { panel_membership_id: { in: memIds } } } },
      ],
    })
  }

  // Filters
  if (filters.panel_term_id !== undefined && filters.panel_term_id !== null) {
    andClauses.push({ panel_term_id: BigInt(filters.panel_term_id) })
  }

  if (filters.team_id !== undefined && filters.team_id !== null) {
    andClauses.push({ team_id: BigInt(filters.team_id) })
  }

  if (filters.status) {
    andClauses.push({ status: filters.status })
  }

  if (filters.priority) {
    andClauses.push({ priority: filters.priority })
  }

  if (filters.search && typeof filters.search === 'string' && filters.search.trim()) {
    const term = filters.search.trim()
    andClauses.push({
      OR: [
        { task_title: { contains: term, mode: 'insensitive' } },
        { task_description: { contains: term, mode: 'insensitive' } },
      ],
    })
  }

  const where = andClauses.length > 0 ? { AND: andClauses } : {}

  const total = await db.adm_tasks.count({ where })
  if (total === 0) {
    return { tasks: [], total: 0 }
  }

  const rows = await db.adm_tasks.findMany({
    where,
    include: TASK_DETAIL_INCLUDE,
    orderBy: [{ created_at: 'desc' }, { task_id: 'desc' }],
    take: limit,
    skip: offset,
  })

  return {
    tasks: rows.map(flattenTaskRow),
    total,
  }
}

export async function update(db, taskId, fields = {}) {
  const allowlist = ['task_title', 'task_description', 'priority', 'due_at', 'team_id']
  const data = {}

  for (const key of allowlist) {
    if (Object.prototype.hasOwnProperty.call(fields, key) && fields[key] !== undefined) {
      if (key === 'team_id') {
        data.team_id = BigInt(fields.team_id)
      } else if (key === 'due_at') {
        data.due_at = fields.due_at ? new Date(fields.due_at) : null
      } else {
        data[key] = fields[key]
      }
    }
  }

  if (Object.keys(data).length === 0) return null

  try {
    return await db.adm_tasks.update({
      where: { task_id: BigInt(taskId) },
      data,
    })
  } catch (err) {
    if (err?.code === 'P2025') return null
    throw err
  }
}

export async function updateStatus(
  db,
  taskId,
  { status, expected_status, blocked_reason = null, completed_at = null }
) {
  const data = {
    status,
    blocked_reason,
    completed_at: completed_at ? new Date(completed_at) : null,
  }

  if (expected_status !== undefined) {
    const result = await db.adm_tasks.updateMany({
      where: {
        task_id: BigInt(taskId),
        status: expected_status,
      },
      data,
    })
    if (result.count === 0) return null
    return db.adm_tasks.findUnique({ where: { task_id: BigInt(taskId) } })
  }

  try {
    return await db.adm_tasks.update({
      where: { task_id: BigInt(taskId) },
      data,
    })
  } catch (err) {
    if (err?.code === 'P2025') return null
    throw err
  }
}

export async function deleteById(db, taskId) {
  const tid = BigInt(taskId)
  await db.adm_task_submission_files.deleteMany({
    where: { task_submission: { task_assignee: { task_id: tid } } },
  })
  await db.adm_task_submission_reviews.deleteMany({
    where: { task_submission: { task_assignee: { task_id: tid } } },
  })
  await db.adm_task_submissions.deleteMany({
    where: { task_assignee: { task_id: tid } },
  })
  await db.adm_task_comments.deleteMany({
    where: { task_id: tid },
  })
  await db.adm_task_status_history.deleteMany({
    where: { task_id: tid },
  })
  await db.adm_task_assignees.deleteMany({
    where: { task_id: tid },
  })
  try {
    return await db.adm_tasks.delete({
      where: { task_id: tid },
    })
  } catch (err) {
    if (err?.code === 'P2025') return null
    throw err
  }
}
