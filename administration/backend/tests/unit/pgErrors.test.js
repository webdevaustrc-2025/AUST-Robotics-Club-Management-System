/**
 * pgErrors.test.js — Unit Tests for Prisma & PostgreSQL Error Mapping
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mapPgError, AppError } from '../../utils/pgErrors.js'
import { ERROR_CODES } from '../../constants/taskConstants.js'

describe('pgErrors Utility Unit Suite', () => {
  it('passes through existing AppError instances unmodified', () => {
    const custom = new AppError('Custom forbidden', { status: 403, code: ERROR_CODES.FORBIDDEN })
    const mapped = mapPgError(custom)
    assert.equal(mapped, custom)
    assert.equal(mapped.status, 403)
    assert.equal(mapped.code, ERROR_CODES.FORBIDDEN)
  })

  it('maps P2003 / 23503 foreign key violation to 422 REFERENCE_NOT_FOUND', () => {
    const prismaErr = { code: 'P2003', message: 'Foreign key constraint failed on field: team_id' }
    const mappedPrisma = mapPgError(prismaErr)
    assert.equal(mappedPrisma.status, 422)
    assert.equal(mappedPrisma.code, ERROR_CODES.REFERENCE_NOT_FOUND)

    const pgErr = { code: '23503', message: 'foreign key constraint "fk_team" failed' }
    const mappedPg = mapPgError(pgErr)
    assert.equal(mappedPg.status, 422)
    assert.equal(mappedPg.code, ERROR_CODES.REFERENCE_NOT_FOUND)
  })

  it('maps P2003 / 23503 in delete context to 409 ASSIGNEE_IN_USE', () => {
    const mappedPrisma = mapPgError({ code: 'P2003' }, { isDelete: true })
    assert.equal(mappedPrisma.status, 409)
    assert.equal(mappedPrisma.code, ERROR_CODES.ASSIGNEE_IN_USE)

    const mappedPg = mapPgError({ code: '23503' }, { isDelete: true })
    assert.equal(mappedPg.status, 409)
    assert.equal(mappedPg.code, ERROR_CODES.ASSIGNEE_IN_USE)
  })

  it('maps P2002 / 23505 unique constraint violation to 409 CONFLICT', () => {
    const mappedPrisma = mapPgError({ code: 'P2002' })
    assert.equal(mappedPrisma.status, 409)
    assert.equal(mappedPrisma.code, ERROR_CODES.CONFLICT)

    const mappedPg = mapPgError({ code: '23505' })
    assert.equal(mappedPg.status, 409)
    assert.equal(mappedPg.code, ERROR_CODES.CONFLICT)
  })

  it('maps P2025 record not found to 404 TASK_NOT_FOUND', () => {
    const mapped = mapPgError({ code: 'P2025' })
    assert.equal(mapped.status, 404)
    assert.equal(mapped.code, ERROR_CODES.TASK_NOT_FOUND)
  })

  it('maps P2000, P2007, P2023 and PG 23514/22P02/22003 to 400 VALIDATION_ERROR', () => {
    for (const code of ['P2000', 'P2007', 'P2023', '23514', '22P02', '22003']) {
      const err = mapPgError({ code })
      assert.equal(err.status, 400)
      assert.equal(err.code, ERROR_CODES.VALIDATION_ERROR)
    }
  })

  it('maps unknown error to 500 INTERNAL_ERROR with generic message and no SQL text', () => {
    const unknown = { code: '42P01', message: 'relation "secret_table" does not exist' }
    const mapped = mapPgError(unknown)
    assert.equal(mapped.status, 500)
    assert.equal(mapped.code, ERROR_CODES.INTERNAL_ERROR)
    assert.equal(mapped.message, 'An unexpected database error occurred')
    assert.ok(!mapped.message.includes('secret_table'))
  })
})
