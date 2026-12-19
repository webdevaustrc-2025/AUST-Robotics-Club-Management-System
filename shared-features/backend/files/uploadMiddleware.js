import multer from 'multer'
import env from '../../../server/config/env.js'
import ApiError from '../errors/ApiError.js'

/**
 * Multipart parsing for the shared file API.
 *
 * Files are held in memory only long enough to stream them to the storage
 * provider; nothing is written to local disk. Size and MIME limits are enforced
 * before the controller (and therefore before any storage call) runs.
 */

const storage = multer.memoryStorage()

function fileFilter(req, file, cb) {
  const allowed = env.uploads.allowedMimeTypes
  if (allowed.includes(String(file.mimetype || '').toLowerCase())) {
    cb(null, true)
    return
  }

  cb(
    ApiError.badRequest('This file type is not allowed.', [
      {
        field: 'file',
        message: `Allowed types: ${allowed.join(', ')}`,
      },
    ]),
  )
}

const uploadSingle = multer({
  storage,
  fileFilter,
  limits: { fileSize: env.uploads.maxFileSizeBytes, files: 1 },
}).single('file')

/**
 * Express middleware wrapper that turns multer errors into the shared error
 * shape and hands valid uploads to the next handler as `req.file`.
 */
function uploadFile(req, res, next) {
  uploadSingle(req, res, (error) => {
    if (!error) {
      next()
      return
    }

    if (error instanceof ApiError) {
      next(error)
      return
    }

    if (error?.code === 'LIMIT_FILE_SIZE') {
      next(
        ApiError.badRequest('The file is too large.', [
          {
            field: 'file',
            message: `Maximum size is ${Math.floor(env.uploads.maxFileSizeBytes / (1024 * 1024))} MB`,
          },
        ]),
      )
      return
    }

    next(ApiError.badRequest(error?.message || 'The file could not be read.'))
  })
}

export { uploadFile }
export default uploadFile
