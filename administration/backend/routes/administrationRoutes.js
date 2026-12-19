import { Router } from 'express'
import asyncHandler from '../../../shared-features/backend/middleware/asyncHandler.js'
import formController from '../controllers/formController.js'
import applicationReviewController from '../controllers/applicationReviewController.js'

const router = Router()

// Authentication/RBAC middleware is intentionally absent for now; the frontend
// route guard is not a security boundary, so this must be added before launch.
router.get('/forms', asyncHandler(formController.listForms))
router.post('/forms', asyncHandler(formController.createForm))
router.patch('/forms/status', asyncHandler(formController.updateStatuses))
router.get('/forms/:formKey', asyncHandler(formController.getForm))
router.put('/forms/:formKey', asyncHandler(formController.updateForm))
router.put('/forms/:formKey/definition', asyncHandler(formController.saveDefinition))
router.post('/forms/:formKey/publish', asyncHandler(formController.publishForm))
router.post('/forms/:formKey/unpublish', asyncHandler(formController.unpublishForm))
router.get('/forms/:formKey/public', asyncHandler(formController.getPublicForm))
router.post('/forms/:formKey/submissions', asyncHandler(formController.submitPublicForm))
router.get('/forms/:formKey/responses', asyncHandler(formController.getFormResponses))
router.post('/forms/:formKey/duplicate', asyncHandler(formController.duplicate))
router.delete('/forms/:formKey', asyncHandler(formController.removeForm))

// Application review (submissions + review/status history)
router.get('/applications', asyncHandler(applicationReviewController.listApplications))
router.get('/applications/:submissionId', asyncHandler(applicationReviewController.getApplication))
router.post('/applications/:submissionId/review', asyncHandler(applicationReviewController.reviewApplication))

export default router