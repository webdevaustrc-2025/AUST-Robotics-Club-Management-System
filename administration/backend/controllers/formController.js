import * as formService from '../services/formService.js'
import * as submissionService from '../services/submissionService.js'
import ApiError from '../../../shared-features/backend/errors/ApiError.js'

/**
 * HTTP layer for Administration dynamic forms.
 * Public for now — authentication and RBAC middleware land in a later phase.
 */

function send(res, status, data) {
  res.status(status).json(data)
}

/** GET /api/administration/forms */
async function listForms(req, res) {
  send(res, 200, { data: await formService.getForms() })
}

/** GET /api/administration/forms/:formKey */
async function getForm(req, res) {
  send(res, 200, { data: await formService.getFormDefinition(req.params.formKey) })
}

/** POST /api/administration/forms */
async function createForm(req, res) {
  const created = await formService.createForm(req.body)
  send(res, 201, { data: created })
}

/** PUT /api/administration/forms/:formKey — metadata only */
async function updateForm(req, res) {
  send(res, 200, { data: await formService.updateFormMetadata(req.params.formKey, req.body) })
}

/** PUT /api/administration/forms/:formKey/definition — full builder save */
async function saveDefinition(req, res) {
  send(res, 200, { data: await formService.saveFormDefinition(req.params.formKey, req.body) })
}

/** DELETE /api/administration/forms/:formKey */
async function removeForm(req, res) {
  send(res, 200, { data: await formService.deleteForm(req.params.formKey) })
}

/** POST /api/administration/forms/:formKey/duplicate */
async function duplicate(req, res) {
  send(res, 201, { data: await formService.duplicateForm(req.params.formKey) })
}

/** PATCH /api/administration/forms/status — batch status change */
async function updateStatuses(req, res) {
  const { form_ids: formIds, status } = req.body || {}

  const normalized = String(status || '').toUpperCase()
  const allowed = ['DRAFT', 'ACTIVE', 'CLOSED']
  if (!allowed.includes(normalized)) {
    throw ApiError.badRequest('A valid status is required.', [
      { field: 'status', message: `status must be one of: ${allowed.join(', ')}` },
    ])
  }

  send(res, 200, { data: await formService.setFormStatuses(formIds, normalized) })
}

/** POST /api/administration/forms/:formKey/publish */
async function publishForm(req, res) {
  send(res, 200, { data: await formService.publishForm(req.params.formKey) })
}

/** POST /api/administration/forms/:formKey/unpublish */
async function unpublishForm(req, res) {
  send(res, 200, { data: await formService.unpublishForm(req.params.formKey) })
}

/**
 * GET /api/administration/forms/:formKey/public — applicant-facing definition.
 * Intentionally unauthenticated; only active, open forms are returned.
 */
async function getPublicForm(req, res) {
  send(res, 200, { data: await submissionService.getPublicForm(req.params.formKey) })
}

/**
 * POST /api/administration/forms/:formKey/submissions — public response intake.
 * Intentionally unauthenticated; the service enforces fillable state.
 */
async function submitPublicForm(req, res) {
  send(res, 201, { data: await submissionService.submitPublicForm(req.params.formKey, req.body) })
}

/** GET /api/administration/forms/:formKey/responses — administration responses hub. */
async function getFormResponses(req, res) {
  send(res, 200, { data: await submissionService.getFormResponses(req.params.formKey) })
}

export default {
  listForms,
  getForm,
  createForm,
  updateForm,
  saveDefinition,
  removeForm,
  duplicate,
  updateStatuses,
  publishForm,
  unpublishForm,
  getPublicForm,
  submitPublicForm,
  getFormResponses,
}