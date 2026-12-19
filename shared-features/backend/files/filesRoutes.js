import { Router } from 'express'
import asyncHandler from '../middleware/asyncHandler.js'
import uploadMiddleware from './uploadMiddleware.js'
import fileController from './fileController.js'

/**
 * Shared file routes, mounted at `/api/shared/files`.
 *
 * Kept in Shared Features because files are cross-module infrastructure:
 * Event registrations, Administration forms, profile photos, task attachments
 * and generated documents all reference `infra_files.file_id`.
 */
const router = Router()

router.post('/', uploadMiddleware, asyncHandler(fileController.upload))
router.get('/:fileId', asyncHandler(fileController.get))

export default router
