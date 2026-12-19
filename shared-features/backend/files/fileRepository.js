import prisma from '../database/prisma.js'

const db = (client) => client ?? prisma
async function q(client, sql, params = []) {
  const c = db(client)
  const rows = typeof c.$queryRawUnsafe === 'function'
    ? await c.$queryRawUnsafe(sql, ...params)
    : (await c.query(sql, params)).rows
  return { rows }
}

/**
 * Data access for `infra_files`, the single shared file-metadata table.
 *
 * Modules reference uploaded files by `file_id`; they must never create their
 * own file tables. Queries here are parameterized and module-neutral.
 */

/** Columns returned to callers; keeps the API surface stable if the table grows. */
const FILE_COLUMNS = `
  file_id,
  original_name,
  stored_name,
  storage_provider,
  storage_key,
  public_url,
  mime_type,
  file_size_bytes,
  checksum_sha256,
  status,
  metadata,
  created_at`

/**
 * Inserts one file-metadata row and returns the stored record.
 * `uploaded_by_user_id` is left NULL for public/authenticated-less uploads and
 * is set by callers once the auth phase provides a verified user id.
 */
export async function insertFile(
  {
    uploadedByUserId = null,
    originalName,
    storedName = null,
    storageProvider,
    storageKey,
    publicUrl = null,
    mimeType = null,
    fileSizeBytes = null,
    checksumSha256 = null,
    metadata = null,
  },
  client,
) {
  const { rows } = await q(client,
    `INSERT INTO infra_files (
       uploaded_by_user_id,
       original_name,
       stored_name,
       storage_provider,
       storage_key,
       public_url,
       mime_type,
       file_size_bytes,
       checksum_sha256,
       metadata
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING ${FILE_COLUMNS}`,
    [
      uploadedByUserId,
      originalName,
      storedName,
      storageProvider,
      storageKey,
      publicUrl,
      mimeType,
      fileSizeBytes,
      checksumSha256,
      metadata == null ? null : JSON.stringify(metadata),
    ],
  )

  return rows[0]
}

/** Returns one file record by id, or null. */
export async function findFileById(fileId, client) {
  const { rows } = await q(client,
    `SELECT ${FILE_COLUMNS}
       FROM infra_files
      WHERE file_id = $1`,
    [fileId],
  )
  return rows[0] || null
}

/**
 * Returns the subset of `fileIds` that exist and are ACTIVE. Used to verify
 * that answers only reference files this system actually stored.
 */
export async function findActiveFileIds(fileIds, client) {
  const ids = [...new Set((fileIds ?? []).map(Number).filter(Number.isInteger))]
  if (ids.length === 0) return []

  const { rows } = await q(client,
    `SELECT file_id
       FROM infra_files
      WHERE status = 'ACTIVE' AND file_id = ANY($1::bigint[])`,
    [ids],
  )
  return rows.map((row) => Number(row.file_id))
}

export { FILE_COLUMNS }
