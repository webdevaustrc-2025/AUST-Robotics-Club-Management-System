import pg from 'pg'
import env from '../../../server/config/env.js'

const { Pool } = pg

pg.types.setTypeParser(20, (value) => Number(value))
pg.types.setTypeParser(1082, (value) => value)

const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: true,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
})

export async function query(text, params) {
  return pool.query(text, params)
}

export default pool
