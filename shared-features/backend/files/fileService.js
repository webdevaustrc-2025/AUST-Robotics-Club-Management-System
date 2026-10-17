import { createHash } from 'node:crypto'
import env from '../../../server/config/env.js'
import ApiError from '../errors/ApiError.js'
import { uploadBuffer, isCloudinaryConfigured } from './cloudinaryStorage.js'
import * as fileRepo from './fileRepository.js'

/**
 * Shared file service.
 *
 * Any module may upload a file here and persist only the returned `file_id` on
 * its own business rows. Storage goes through the shared Cloudinary adapter;
 * metadata goes into `infra_files`.
 */

const STORAGE_PROVIDER = 'CLOUDINARY'
const MAX_ORIGINAL_NAME_LENGTH = 255

/** sha256 of the raw bytes — lets us detect duplicate/identical uploads later. */
function checksum(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

function truncate(value, max) {
  const text = String(value ?? '')
  return text.length > max ? text.slice(0, max) : text
}

/** Projects an `infra_files` row into the frontend-facing shape. */
export function toFileMetadata(row) {
  if (!row) return null
  return {
    file_id: Number(row.file_id),
    original_name: row.original_name,
    mime_type: row.mime_type,
    file_size_bytes: row.file_size_bytes != null ? Number(row.file_size_bytes) : null,
    public_url: row.public_url,
    storage_provider: row.storage_provider,
    status: row.status,
    created_at: row.created_at,
  }
}

/**
 * Uploads an in-memory multipart file to storage and records its metadata.
 * Throws a 400 when no file is supplied and 503 when storage is unconfigured.
 */
export async function uploadFile(file, { uploadedByUserId = null } = {}) {
  if (!file || !file.buffer) {
    throw ApiError.badRequest('A file is required.', [
      { field: 'file', message: 'Attach a file using the "file" form field' },
    ])
  }

  if (!isCloudinaryConfigured()) {
    throw ApiError.unavailable(
      'File storage is not configured yet. Set the CLOUDINARY_* environment variables.',
    )
  }

  const result = await uploadBuffer(file.buffer)

  const row = await fileRepo.insertFile({
    uploadedByUserId,
    originalName: truncate(file.originalname, MAX_ORIGINAL_NAME_LENGTH),
    storedName: truncate(result.public_id, MAX_ORIGINAL_NAME_LENGTH),
    storageProvider: STORAGE_PROVIDER,
    storageKey: result.public_id,
    publicUrl: result.secure_url,
    mimeType: file.mimetype ?? null,
    fileSizeBytes: file.size ?? file.buffer.length,
    checksumSha256: checksum(file.buffer),
    metadata: {
      asset_id: result.asset_id ?? null,
      resource_type: result.resource_type ?? null,
      format: result.format ?? null,
      width: result.width ?? null,
      height: result.height ?? null,
      bytes: result.bytes ?? null,
      folder: result.folder ?? env.cloudinary.folder,
      original_filename: result.original_filename ?? null,
    },
  })

  return toFileMetadata(row)
}

/** Returns file metadata by id, or throws 404. */
export async function getFile(fileId) {
  const id = Number(fileId)
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('A valid file id is required.')
  }

  const row = await fileRepo.findFileById(id)
  if (!row || row.status !== 'ACTIVE') {
    throw ApiError.notFound('File not found.')
  }

  return toFileMetadata(row)
}

export default { uploadFile, getFile, toFileMetadata }
