/**
 * withTransaction.js — Prisma Transaction Helper
 *
 * Executes database operations atomically inside `prisma.$transaction`.
 */

import prisma from '../../../shared-features/backend/database/prisma.js'

/**
 * Runs an asynchronous callback inside a Prisma interactive transaction.
 * Accepts an optional PrismaClient/mock db instance, defaulting to the shared Prisma client.
 */
export async function withTransaction(callback, db = prisma) {
  if (db && typeof db.$transaction === 'function') {
    return db.$transaction((tx) => callback(tx))
  }
  return callback(db)
}

export default withTransaction
