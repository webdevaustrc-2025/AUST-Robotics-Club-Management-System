import dotenv from 'dotenv'

dotenv.config()

const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is not configured. Copy .env.example to .env and set it to your Neon PostgreSQL connection string.',
  )
}

const DEFAULT_ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]

const allowedMimeTypes = (process.env.UPLOAD_ALLOWED_MIME_TYPES || '')
  .split(',')
  .map((type) => type.trim().toLowerCase())
  .filter(Boolean)

const env = {
  port: Number(process.env.PORT) || 5000,
  databaseUrl,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  // Cloudinary credentials stay empty until an operator fills them in; the
  // upload endpoint fails clearly (503) instead of silently misbehaving.
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'austrc',
  },
  uploads: {
    maxFileSizeBytes: Number(process.env.UPLOAD_MAX_FILE_SIZE_BYTES) || 5 * 1024 * 1024,
    allowedMimeTypes: allowedMimeTypes.length > 0 ? allowedMimeTypes : DEFAULT_ALLOWED_MIME_TYPES,
  },
}

export default env