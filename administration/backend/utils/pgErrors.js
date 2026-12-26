/**
 * pgErrors.js — Database Error Handling & Application Error Class
 *
 * Maps Prisma ORM and PostgreSQL error codes to standard HTTP status codes and domain error objects.
 * Prevents raw SQL/Prisma traces from leaking to clients.
 */

import { ERROR_CODES } from '../constants/taskConstants.js'

export class AppError extends Error {
  constructor(message, { status = 400, code = ERROR_CODES.VALIDATION_ERROR, details = null } = {}) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.statusCode = status
    this.code = code
    this.details = details
  }
}

/**
 * Maps a Prisma/PostgreSQL or runtime error into a sanitized AppError with appropriate status.
 */
export function mapPgError(err, context = {}) {
  if (err instanceof AppError) {
    return err
  }

  const code = err?.code

  switch (code) {
    // Foreign key violation (Prisma P2003 / PG 23503)
    case 'P2003':
    case '23503': {
      if (context.isDelete) {
        return new AppError('Cannot delete or unassign resource: it is referenced by other records', {
          status: 409,
          code: ERROR_CODES.ASSIGNEE_IN_USE,
        })
      }
      return new AppError('Referenced resource not found', {
        status: 422,
        code: ERROR_CODES.REFERENCE_NOT_FOUND,
      })
    }

    // Unique constraint violation (Prisma P2002 / PG 23505)
    case 'P2002':
    case '23505': {
      return new AppError('A record with the specified unique values already exists', {
        status: 409,
        code: ERROR_CODES.CONFLICT,
      })
    }

    // Record not found (Prisma P2025)
    case 'P2025': {
      return new AppError('Task not found', {
        status: 404,
        code: ERROR_CODES.TASK_NOT_FOUND,
      })
    }

    // Check/value/input constraint violations (Prisma P2000, P2007, P2023 / PG 23514, 22P02, 22003)
    case 'P2000':
    case 'P2007':
    case 'P2023':
    case '23514':
    case '22P02':
    case '22003': {
      return new AppError('Invalid parameter format or value violates validation constraints', {
        status: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      })
    }

    default: {
      return new AppError('An unexpected database error occurred', {
        status: 500,
        code: ERROR_CODES.INTERNAL_ERROR,
      })
    }
  }
}
