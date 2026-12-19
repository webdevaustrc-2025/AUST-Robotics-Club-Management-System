import ApiError from '../errors/ApiError.js'
import env from '../../../server/config/env.js'

/**
 * Global JSON error handler. Keeps response shape consistent across modules:
 * `{ error: { code, message, details? } }`.
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err)
    return
  }

  if (err instanceof ApiError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
    })
    return
  }

  // PostgreSQL constraint violations map to client errors rather than 500s.
  if (err?.code === '23505') {
    res.status(409).json({
      error: { code: 'DUPLICATE', message: 'A record with these unique values already exists.' },
    })
    return
  }

  if (err?.code === '23503') {
    res.status(409).json({
      error: { code: 'IN_USE', message: 'This record is still referenced by other records.' },
    })
    return
  }

  if (err?.code === '22P02') {
    res.status(400).json({
      error: { code: 'INVALID_INPUT', message: 'One or more values have the wrong format.' },
    })
    return
  }

  console.error('[error]', err)

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong while processing the request.',
      ...(env.nodeEnv === 'development' && err?.message ? { details: err.message } : {}),
    },
  })
}

export default errorHandler