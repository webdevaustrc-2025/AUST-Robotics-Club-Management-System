/**
 * Wraps an async route handler so rejected promises reach Express error middleware.
 */
function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

export default asyncHandler