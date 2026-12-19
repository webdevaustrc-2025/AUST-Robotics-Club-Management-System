import ApiError from '../../../shared-features/backend/errors/ApiError.js'
import prisma from '../../../shared-features/backend/database/prisma.js'
import * as repo from '../repositories/applicationReviewRepository.js'

const ALLOWED_STATUSES = ['SUBMITTED', 'DRAFT', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'WITHDRAWN']

function normalizeStatus(value) {
  const status = String(value || '').trim().toUpperCase()
  if (!ALLOWED_STATUSES.includes(status)) {
    throw ApiError.badRequest('A valid application status is required.', [
      { field: 'status', message: `status must be one of: ${ALLOWED_STATUSES.join(', ')}` },
    ])
  }
  return status
}

function toSubmission(row) {
  return {
    submission_id: Number(row.submission_id),
    form_id: Number(row.form_id),
    form_key: row.form_key,
    form_name: row.form_name,
    form_type: row.form_type,
    submission_number: row.submission_number,
    applicant_user_id: row.applicant_user_id != null ? Number(row.applicant_user_id) : null,
    applicant_name_snapshot: row.applicant_name_snapshot,
    applicant_email_snapshot: row.applicant_email_snapshot,
    status: row.status,
    latest_review_status: row.latest_review_status ?? null,
    answer_count: row.answer_count != null ? Number(row.answer_count) : 0,
    submitted_at: row.submitted_at,
    reviewed_at: row.reviewed_at,
    withdrawn_at: row.withdrawn_at,
    created_at: row.created_at,
  }
}

function toAnswer(answer) {
  return {
    answer_id: Number(answer.answer_id),
    field_id: Number(answer.field_id),
    field_key: answer.field_key_snapshot,
    label: answer.field_label_snapshot,
    field_type: answer.field_type_snapshot,
    value_text: answer.value_text,
    value_number: answer.value_number != null ? Number(answer.value_number) : null,
    value_date: answer.value_date,
    value_json: answer.value_json,
    file_id: answer.file_id != null ? Number(answer.file_id) : null,
    file_name: answer.file_name ?? null,
    file_url: answer.file_url ?? null,
    options: answer.options || [],
  }
}

export async function listApplications(filters = {}) {
  const rows = await repo.listApplications(filters)
  return rows.map(toSubmission)
}

export async function getApplication(submissionId) {
  const id = Number(submissionId)
  if (!Number.isInteger(id) || id <= 0) throw ApiError.badRequest('Invalid submission id.')

  const submission = await repo.findApplicationById(id)
  if (!submission) throw ApiError.notFound('Application was not found.')

  const [answers, reviews, history] = await Promise.all([
    repo.listAnswersForSubmission(id),
    repo.listReviews(id),
    repo.listStatusHistory(id),
  ])

  return {
    submission: toSubmission(submission),
    answers: answers.map(toAnswer),
    reviews: reviews.map((r) => ({
      application_review_id: Number(r.application_review_id),
      submission_id: Number(r.submission_id),
      reviewer_user_id: Number(r.reviewer_user_id),
      reviewer_email: r.reviewer_email ?? null,
      selection_status: r.selection_status,
      remarks: r.remarks,
      reviewed_at: r.reviewed_at,
      created_at: r.created_at,
    })),
    status_history: history.map((h) => ({
      application_status_history_id: Number(h.application_status_history_id),
      submission_id: Number(h.submission_id),
      from_status: h.from_status,
      to_status: h.to_status,
      changed_by_user_id: h.changed_by_user_id != null ? Number(h.changed_by_user_id) : null,
      changed_by_email: h.changed_by_email ?? null,
      reason: h.reason,
      created_at: h.created_at,
    })),
  }
}

export async function reviewApplication(submissionId, body = {}) {
  const id = Number(submissionId)
  if (!Number.isInteger(id) || id <= 0) throw ApiError.badRequest('Invalid submission id.')

  const toStatus = normalizeStatus(body.selection_status || body.status)
  const remarks = typeof body.remarks === 'string' ? body.remarks.trim() || null : null
  const reason = typeof body.reason === 'string' ? body.reason.trim() || null : remarks

  return prisma.$transaction(async (tx) => {
    const submission = await repo.findApplicationById(id, tx)
    if (!submission) throw ApiError.notFound('Application was not found.')

    const fromStatus = submission.status
    if (fromStatus === toStatus && !remarks) {
      return getApplication(id)
    }

    const reviewerUserId = Number(body.reviewer_user_id) > 0
      ? Number(body.reviewer_user_id)
      : await repo.findDefaultReviewer(tx)

    if (!reviewerUserId) {
      throw ApiError.unavailable(
        'No active core_users row exists to record the review. Create a user first or send reviewer_user_id.',
      )
    }

    // Record review decision (adm_application_reviews) and status transition history.
    await repo.insertReview({
      submissionId: id,
      reviewerUserId,
      selectionStatus: toStatus,
      remarks,
    }, tx)

    await repo.insertStatusHistory({
      submissionId: id,
      fromStatus,
      toStatus,
      changedByUserId: reviewerUserId,
      reason,
    }, tx)

    await repo.updateSubmissionStatus(id, toStatus, tx)

    // Return fresh detail.
    const answers = await repo.listAnswersForSubmission(id, tx)
    const reviews = await repo.listReviews(id, tx)
    const history = await repo.listStatusHistory(id, tx)
    const updated = await repo.findApplicationById(id, tx)

    return {
      submission: toSubmission(updated),
      answers: answers.map(toAnswer),
      reviews: reviews.map((r) => ({
        application_review_id: Number(r.application_review_id),
        submission_id: Number(r.submission_id),
        reviewer_user_id: Number(r.reviewer_user_id),
        reviewer_email: r.reviewer_email ?? null,
        selection_status: r.selection_status,
        remarks: r.remarks,
        reviewed_at: r.reviewed_at,
        created_at: r.created_at,
      })),
      status_history: history.map((h) => ({
        application_status_history_id: Number(h.application_status_history_id),
        submission_id: Number(h.submission_id),
        from_status: h.from_status,
        to_status: h.to_status,
        changed_by_user_id: h.changed_by_user_id != null ? Number(h.changed_by_user_id) : null,
        changed_by_email: h.changed_by_email ?? null,
        reason: h.reason,
        created_at: h.created_at,
      })),
    }
  })
}

export default { listApplications, getApplication, reviewApplication }
