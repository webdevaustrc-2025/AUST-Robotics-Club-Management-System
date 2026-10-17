import * as fileService from './fileService.js'

/**
 * HTTP layer for the shared file API.
 *
 * `upload` is intentionally unauthenticated because public forms accept
 * attachments from applicants who have no account. Once the auth phase lands,
 * authenticated uploads should set `uploaded_by_user_id` from the verified
 * identity; never from a client-supplied value.
 */

/** POST /api/shared/files */
async function upload(req, res) {
  const data = await fileService.uploadFile(req.file, { uploadedByUserId: null })
  res.status(201).json({ data })
}

/** GET /api/shared/files/:fileId */
async function get(req, res) {
  const data = await fileService.getFile(req.params.fileId)
  res.status(200).json({ data })
}

export default { upload, get }
