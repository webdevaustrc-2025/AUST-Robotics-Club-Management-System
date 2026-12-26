import { Router } from 'express'
import { createTaskRouter } from '../administration/backend/routes/taskRoutes.js'
import prisma from '../shared-features/backend/database/prisma.js'

const router = Router()

router.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

// Administration Authentication & Permission Middleware
// In production, refuse dev header/default-user fallback until Shared Features mounts real auth (D2).
const authenticate = async (req, res, next) => {
  try {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEV_AUTH !== 'true') {
      return res.status(501).json({
        error: {
          code: 'AUTH_NOT_CONFIGURED',
          message: 'Shared authentication middleware is not configured for production',
        },
      })
    }

    // 1. Explicit headers (useful for dev, testing, and multi-user switching)
    const headerUserId = req.headers['x-user-id'] || req.headers['x-acting-user-id'] || req.headers['x-test-user-id']
    if (headerUserId) {
      req.user = { user_id: Number(headerUserId) || headerUserId }
      return next()
    }

    const headerEmail = req.headers['x-user-email']
    if (headerEmail) {
      const user = await prisma.core_users.findUnique({
        where: { email: headerEmail.trim().toLowerCase() },
        select: { user_id: true, email: true },
      })
      if (user) {
        req.user = { user_id: Number(user.user_id), email: user.email }
        return next()
      }
    }

    // 2. Default to active user in the database (dev only)
    const defaultUser = await prisma.core_users.findFirst({
      where: { status: 'ACTIVE' },
      orderBy: { user_id: 'asc' },
      select: { user_id: true, email: true },
    })
    if (defaultUser) {
      req.user = { user_id: Number(defaultUser.user_id), email: defaultUser.email }
      return next()
    }

    req.user = { user_id: 1 }
    next()
  } catch (err) {
    next(err)
  }
}

const requirePermission = (requiredPerm) => (req, res, next) => {
  const permsHeader = req.headers['x-test-perms']
  let perms = []
  if (permsHeader === undefined) {
    perms = ['adm.task.create', 'adm.task.view_all', 'adm.task.manage']
  } else if (permsHeader) {
    perms = permsHeader.split(',').map((p) => p.trim())
  }

  if (perms.length > 0 && !perms.includes(requiredPerm)) {
    return res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: `Permission denied: required "${requiredPerm}"`,
      },
    })
  }
  next()
}

// Teams endpoint
router.get('/administration/teams', async (req, res, next) => {
  try {
    const teams = await prisma.adm_teams.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { team_name: 'asc' },
      select: {
        team_id: true,
        team_key: true,
        team_name: true,
        description: true,
        status: true,
      },
    })
    res.json({
      data: teams.map((t) => ({
        ...t,
        team_id: Number(t.team_id),
      })),
    })
  } catch (err) {
    next(err)
  }
})

// Panel terms endpoint
router.get('/administration/panel-terms', async (req, res, next) => {
  try {
    const terms = await prisma.adm_panel_terms.findMany({
      orderBy: { start_date: 'desc' },
      select: {
        panel_term_id: true,
        panel_title: true,
        status: true,
        start_date: true,
        end_date: true,
        _count: {
          select: {
            panel_memberships: {
              where: { status: 'ACTIVE' },
            },
          },
        },
      },
    })
    res.json({
      data: terms.map((t) => ({
        panel_term_id: Number(t.panel_term_id),
        panel_title: t.panel_title,
        term_name: t.panel_title,
        status: t.status,
        start_date: t.start_date,
        end_date: t.end_date,
        active_membership_count: Number(t._count?.panel_memberships || 0),
      })),
    })
  } catch (err) {
    next(err)
  }
})

router.use(
  '/administration/tasks',
  createTaskRouter({
    authenticate,
    requirePermission,
  })
)

export default router
