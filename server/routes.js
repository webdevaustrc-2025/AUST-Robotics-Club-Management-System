import { Router } from 'express'
import eventRoutes from '../event-management/backend/routes/eventRoutes.js'

const router = Router()

router.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

router.use('/events', eventRoutes)

export default router
