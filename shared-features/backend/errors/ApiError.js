/**
 * Module-neutral HTTP error carrying an HTTP status and a stable machine code.
 * Controllers throw it; the shared error middleware turns it into a response.
 */
class ApiError extends Error {
  constructor(status, message, { code = 'ERROR', details = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  static badRequest(message, details) {
    return new ApiError(400, message, { code: 'VALIDATION_FAILED', details })
  }

  static unauthorized(message = 'Authentication required') {
    return new ApiError(401, message, { code: 'UNAUTHENTICATED' })
  }

  static forbidden(message = 'You do not have permission to perform this action') {
    return new ApiError(403, message, { code: 'FORBIDDEN' })
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(404, message, { code: 'NOT_FOUND' })
  }

  static conflict(message, details) {
    return new ApiError(409, message, { code: 'CONFLICT', details })
  }

  static unavailable(message, details) {
    return new ApiError(503, message, { code: 'SERVICE_UNAVAILABLE', details })
  }
}

export default ApiError