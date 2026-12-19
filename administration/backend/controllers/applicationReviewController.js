import * as service from '../services/applicationReviewService.js'

function send(res, status, data) {
  res.status(status).json(data)
}

/** GET /api/administration/applications */
async function listApplications(req, res) {
  const { form_id: formId, status, q } = req.query || {}
  send(res, 200, { data: await service.listApplications({ formId, status, q }) })
}

/** GET /api/administration/applications/:submissionId */
async function getApplication(req, res) {
  send(res, 200, { data: await service.getApplication(req.params.submissionId) })
}

/** POST /api/administration/applications/:submissionId/review */
async function reviewApplication(req, res) {
  send(res, 200, { data: await service.reviewApplication(req.params.submissionId, req.body) })
}

export default { listApplications, getApplication, reviewApplication }
