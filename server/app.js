import express from 'express'
import cors from 'cors'
import routes from './routes.js'
import env from './config/env.js'

const app = express()

app.use(cors({ origin: env.clientUrl, credentials: true }))
app.use(express.json())
app.use('/api', routes)

// Standard JSON error handler
app.use((err, req, res, next) => {
  void next
  const status = err.status || err.statusCode || 500
  const code = err.code || (status === 500 ? 'INTERNAL_ERROR' : 'ERROR')
  res.status(status).json({
    error: {
      code,
      message: err.message || 'An unexpected error occurred',
      details: err.details,
    },
  })
})

export default app
