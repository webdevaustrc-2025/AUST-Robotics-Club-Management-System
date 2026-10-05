import ApiError from '../errors/ApiError.js'

/**
 * Terminal middleware for unmatched `/api` paths.
 */
function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`No API route matches ${req.method} ${req.originalUrl}`))
}

export default notFoundHandler