import prisma from '../../../shared-features/backend/database/prisma.js'

/**
 * Data access for application review workflow (Prisma Client).
 * Uses: adm_form_submissions, adm_form_answers, adm_form_answer_options,
 * adm_application_reviews, adm_application_status_history, adm_forms.
 *
 * Source of truth for schema remains SQL migrations in database/.
 */

const db = (client) => client ?? prisma

export async function listApplications({ formId = null, status = null, q = null } = {}, client) {
  const where = {}
  if (formId) where.form_id = BigInt(formId)
  if (status) where.status = String(status).toUpperCase()
  if (q && String(q).trim()) {
    const term = String(q).trim()
    where.OR = [
      { submission_number: { contains: term, mode: 'insensitive' } },
      { applicant_name_snapshot: { contains: term, mode: 'insensitive' } },
      { applicant_email_snapshot: { contains: term, mode: 'insensitive' } },
      { adm_forms: { form_name: { contains: term, mode: 'insensitive' } } },
    ]
  }

  const rows = await db(client).adm_form_submissions.findMany({
    where,
    orderBy: [{ submitted_at: 'desc' }, { submission_id: 'desc' }],
    include: {
      adm_forms: { select: { form_key: true, form_name: true, form_type: true } },
      _count: { select: { adm_form_answers: true } },
      adm_application_reviews: {
        orderBy: [{ reviewed_at: 'desc' }, { application_review_id: 'desc' }],
        take: 1,
        select: { selection_status: true },
      },
    },
  })

  return rows.map((row) => ({
    submission_id: row.submission_id,
    form_id: row.form_id,
    submission_number: row.submission_number,
    applicant_user_id: row.applicant_user_id,
    applicant_name_snapshot: row.applicant_name_snapshot,
    applicant_email_snapshot: row.applicant_email_snapshot,
    status: row.status,
    submitted_at: row.submitted_at,
    reviewed_at: row.reviewed_at,
    withdrawn_at: row.withdrawn_at,
    created_at: row.created_at,
    form_key: row.adm_forms.form_key,
    form_name: row.adm_forms.form_name,
    form_type: row.adm_forms.form_type,
    answer_count: row._count.adm_form_answers,
    latest_review_status: row.adm_application_reviews[0]?.selection_status ?? null,
  }))
}

export async function findApplicationById(submissionId, client) {
  const row = await db(client).adm_form_submissions.findUnique({
    where: { submission_id: BigInt(submissionId) },
    include: {
      adm_forms: {
        select: { form_key: true, form_name: true, form_type: true, form_description: true },
      },
    },
  })
  if (!row) return null
  return {
    ...row,
    form_key: row.adm_forms.form_key,
    form_name: row.adm_forms.form_name,
    form_type: row.adm_forms.form_type,
    form_description: row.adm_forms.form_description,
  }
}

export async function listAnswersForSubmission(submissionId, client) {
  const rows = await db(client).adm_form_answers.findMany({
    where: { submission_id: BigInt(submissionId) },
    orderBy: { answer_id: 'asc' },
    include: {
      infra_files: { select: { original_name: true, public_url: true } },
      adm_form_answer_options: {
        include: {
          adm_form_field_options: {
            select: { option_label: true, sort_order: true, field_option_id: true },
          },
        },
      },
    },
  })

  return rows.map((row) => ({
    answer_id: row.answer_id,
    field_id: row.field_id,
    value_text: row.value_text,
    value_number: row.value_number,
    value_date: row.value_date,
    value_json: row.value_json,
    file_id: row.file_id,
    field_key_snapshot: row.field_key_snapshot,
    field_label_snapshot: row.field_label_snapshot,
    field_type_snapshot: row.field_type_snapshot,
    file_name: row.infra_files?.original_name ?? null,
    file_url: row.infra_files?.public_url ?? null,
    options: row.adm_form_answer_options
      .map((ao) => ao.adm_form_field_options)
      .sort((a, b) => (a.sort_order - b.sort_order) || Number(a.field_option_id - b.field_option_id))
      .map((o) => o.option_label),
  }))
}

export async function listReviews(submissionId, client) {
  const rows = await db(client).adm_application_reviews.findMany({
    where: { submission_id: BigInt(submissionId) },
    orderBy: [{ reviewed_at: 'desc' }, { application_review_id: 'desc' }],
    include: { core_users: { select: { email: true } } },
  })
  return rows.map((r) => ({ ...r, reviewer_email: r.core_users?.email ?? null }))
}

export async function listStatusHistory(submissionId, client) {
  const rows = await db(client).adm_application_status_history.findMany({
    where: { submission_id: BigInt(submissionId) },
    orderBy: [{ created_at: 'desc' }, { application_status_history_id: 'desc' }],
    include: { core_users: { select: { email: true } } },
  })
  return rows.map((h) => ({ ...h, changed_by_email: h.core_users?.email ?? null }))
}

export async function insertReview({ submissionId, reviewerUserId, selectionStatus, remarks }, client) {
  return db(client).adm_application_reviews.create({
    data: {
      submission_id: BigInt(submissionId),
      reviewer_user_id: BigInt(reviewerUserId),
      selection_status: selectionStatus,
      remarks: remarks ?? null,
      reviewed_at: new Date(),
    },
  })
}

export async function insertStatusHistory({ submissionId, fromStatus, toStatus, changedByUserId, reason }, client) {
  return db(client).adm_application_status_history.create({
    data: {
      submission_id: BigInt(submissionId),
      from_status: fromStatus ?? null,
      to_status: toStatus,
      changed_by_user_id: changedByUserId != null ? BigInt(changedByUserId) : null,
      reason: reason ?? null,
    },
  })
}

export async function updateSubmissionStatus(submissionId, toStatus, client) {
  const shouldMarkReviewed = ['UNDER_REVIEW', 'ACCEPTED', 'REJECTED'].includes(toStatus)
  return db(client).adm_form_submissions.update({
    where: { submission_id: BigInt(submissionId) },
    data: {
      status: toStatus,
      ...(shouldMarkReviewed ? { reviewed_at: new Date() } : {}),
    },
  })
}

export async function findDefaultReviewer(client) {
  const row = await db(client).core_users.findFirst({
    where: { status: 'ACTIVE' },
    orderBy: { user_id: 'asc' },
    select: { user_id: true },
  })
  return row?.user_id ?? null
}
