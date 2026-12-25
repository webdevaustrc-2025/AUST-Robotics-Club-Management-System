import pg from 'pg'

const { Pool } = pg

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
})

// Neon closes idle connections. Without this listener that error stops the server.
pool.on('error', (error) => {
  console.error('[DatabasePoolError]', error.message)
})

export async function query(text, params) {
  return pool.query(text, params)
}

export default pool
