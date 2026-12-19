import { Router } from 'express'
import { checkConnection } from '../shared-features/backend/database/db.js'
import administrationRoutes from '../administration/backend/routes/administrationRoutes.js'
import filesRoutes from '../shared-features/backend/files/filesRoutes.js'
import notFound from '../shared-features/backend/middleware/notFound.js'
import errorHandler from '../shared-features/backend/middleware/errorHandler.js'

const router = Router()

router.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

// Server liveness and database connectivity are reported separately.
router.get('/health/database', async (req, res) => {
  const connected = await checkConnection()
  res.status(connected ? 200 : 503).json({ status: connected ? 'ok' : 'unavailable', database: 'neon-postgresql' })
})

router.use('/administration', administrationRoutes)
router.use('/shared/files', filesRoutes)

router.use(notFound)
router.use(errorHandler)

export default router