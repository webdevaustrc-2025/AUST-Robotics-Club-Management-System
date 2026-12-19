import cloudinary from 'cloudinary'
import env from '../../../server/config/env.js'
import ApiError from '../errors/ApiError.js'

const { v2: cloudinaryV2 } = cloudinary

/**
 * Cloudinary storage adapter for the shared file infrastructure.
 *
 * Only the server ever sees the API secret; it is read from env and never sent
 * to the frontend. The adapter is stateless so it can be reused by any module.
 */

let configured = false

/** True when all required Cloudinary credentials are present. */
export function isCloudinaryConfigured() {
  const { cloudName, apiKey, apiSecret } = env.cloudinary
  return Boolean(cloudName && apiKey && apiSecret)
}

function ensureConfigured() {
  if (!isCloudinaryConfigured()) {
    throw ApiError.unavailable(
      'File storage is not configured yet. Set the CLOUDINARY_* environment variables.',
    )
  }

  if (!configured) {
    cloudinaryV2.config({
      cloud_name: env.cloudinary.cloudName,
      api_key: env.cloudinary.apiKey,
      api_secret: env.cloudinary.apiSecret,
      secure: true,
    })
    configured = true
  }
}

/**
 * Uploads an in-memory buffer to Cloudinary and resolves with the raw result.
 * `resource_type: 'auto'` lets Cloudinary pick image/video/raw per file.
 */
export function uploadBuffer(buffer, { folder = env.cloudinary.folder } = {}) {
  ensureConfigured()

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinaryV2.uploader.upload_stream(
      {
        folder,
        resource_type: 'auto',
        unique_filename: true,
        overwrite: false,
      },
      (error, result) => {
        if (error) {
          reject(ApiError.unavailable('The file could not be uploaded right now.', [error.message]))
          return
        }
        resolve(result)
      },
    )

    uploadStream.end(buffer)
  })
}

export default { isCloudinaryConfigured, uploadBuffer }
