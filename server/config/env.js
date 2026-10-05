import dotenv from 'dotenv'

dotenv.config()

const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is not configured. Copy .env.example to .env and set it to your Neon PostgreSQL connection string.',
  )
}

const env = {
  port: Number(process.env.PORT) || 5000,
  databaseUrl,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
}

export default env