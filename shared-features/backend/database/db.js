import pg from 'pg'
import env from '../../../server/config/env.js'

const { Pool } = pg

const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: { rejectUnauthorized: false },
})

/**
 * Runs a single parameterized query on the shared pool.
 */
export async function query(text, params) {
  return pool.query(text, params)
}

/**
 * Runs `handler` inside a transaction, passing it a dedicated client.
 * Commits on success and rolls back on any thrown error.
 */
export async function withTransaction(handler) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await handler(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

/**
 * Liveness probe for the database. Returns false instead of throwing so the
 * server health endpoint can report it without crashing.
 */
export async function checkConnection() {
  try {
    await pool.query('SELECT 1')
    return true
  } catch (err) {
    console.error('[db] health check failed:', err.message)
    return false
  }
}

export default pool