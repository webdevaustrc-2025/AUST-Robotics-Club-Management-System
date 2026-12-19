import { PrismaClient } from '@prisma/client'

/**
 * Shared Prisma Client (client-only mode).
 *
 * - Source of truth remains SQL migrations/schema in database/.
 * - Do NOT use `prisma migrate` against this project.
 * - Use `prisma db pull` to refresh schema and `prisma generate` after pulls.
 */

// Prisma returns BIGINT columns as JS BigInt, but Express/JSON.stringify cannot
// serialize BigInt. Convert safely (number when safe, else string) to preserve
// API compatibility.
if (!BigInt.prototype.toJSON) {
  // eslint-disable-next-line no-extend-native
  BigInt.prototype.toJSON = function toJSON() {
    const n = Number(this)
    return Number.isSafeInteger(n) ? n : this.toString()
  }
}
const globalForPrisma = globalThis

export const prisma =
  globalForPrisma.__austrcPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__austrcPrisma = prisma
}

export default prisma
