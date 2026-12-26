import * as eventRepo from '../repositories/eventRepository.js'
import * as certRepo from '../repositories/certificateRepository.js'
import {
  validateCertificateStatus,
  validateCreateCertificateInput,
  validateEligibilityInput,
} from '../validators/certificateValidator.js'

function httpError(statusCode, message) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

function handlePgError(error) {
  if (error.code === '23505') {
    throw httpError(409, 'A certificate record already exists for this eligibility entry.')
  }
  throw error
}

async function ensureEventExists(eventId) {
  const event = await eventRepo.findEventById(eventId)
  if (!event) {
    throw httpError(404, 'Event not found.')
  }
  return event
}

/**
 * Shared/Core document adapter placeholder.
 * Reusable template rendering, generated-document creation, and file storage
 * belong in Shared/Core (`infra_document_templates`, `infra_generated_documents`, `infra_files`).
 */
export function buildDownloadAdapter(certificate) {
  if (certificate.status === 'REVOKED') {
    return {
      download_ready: false,
      adapter_status: 'REVOKED',
      message: 'This certificate has been revoked and cannot be downloaded.',
      generated_document_id: certificate.generated_document_id || null,
    }
  }
  if (!certificate.generated_document_id) {
    return {
      download_ready: false,
      adapter_status: 'PENDING_SHARED_RENDERER',
      message:
        'Certificate business record is ready. PDF rendering & file storage will be enabled when Shared/Core document generation is integrated.',
      generated_document_id: null,
    }
  }
  return {
    download_ready: ['AVAILABLE', 'DELIVERED'].includes(certificate.status),
    adapter_status: 'READY',
    message: 'Generated document is linked and ready.',
    generated_document_id: certificate.generated_document_id,
  }
}

export async function getEligibilityOverview(eventId) {
  const event = await ensureEventExists(eventId)
  const registrations = await certRepo.findEligibilityOverviewByEventId(eventId)
  return { event, registrations }
}

export async function saveEligibility(eventId, payload, { authUserId } = {}) {
  await ensureEventExists(eventId)
  const input = validateEligibilityInput(payload)

  const reg = await certRepo.findRegistrationForEligibility(
    eventId,
    input.registration_id,
    input.registration_segment_id,
  )
  if (!reg) {
    throw httpError(404, 'Registration not found for this event.')
  }
  if (input.registration_segment_id !== null && !reg.segment) {
    throw httpError(400, 'Selected registration segment does not belong to this registration.')
  }

  return certRepo.upsertEligibility({
    registrationId: input.registration_id,
    registrationSegmentId: input.registration_segment_id,
    eligibilityType: input.eligibility_type,
    eligible: input.eligible,
    reason: input.reason,
    evaluatedByUserId: authUserId || null,
  })
}

/**
 * Rule-based automatic eligibility evaluation for an event:
 * - Event-level PARTICIPATION: eligible if participant attended >= 1 session,
 *   or if no sessions exist yet and registration is APPROVED/COMPLETED.
 * - Segment-level WINNER: eligible if a result with position_rank 1-3 exists.
 */
export async function evaluateEventEligibility(eventId, { authUserId } = {}) {
  await ensureEventExists(eventId)
  const registrations = await certRepo.findEligibilityOverviewByEventId(eventId)

  let evaluatedCount = 0
  let eligibleCount = 0

  for (const reg of registrations) {
    let eligible
    let reason

    if (reg.registration_status === 'CANCELLED' || reg.registration_status === 'REJECTED') {
      eligible = false
      reason = `Registration status is ${reg.registration_status}.`
    } else if (reg.attended_sessions_count > 0) {
      eligible = true
      reason = `Attended ${reg.attended_sessions_count} session(s).`
    } else if (reg.total_sessions_count === 0 && ['APPROVED', 'COMPLETED'].includes(reg.registration_status)) {
      eligible = true
      reason = `Registration is ${reg.registration_status} (no sessions scheduled).`
    } else {
      eligible = false
      reason =
        reg.total_sessions_count > 0
          ? 'No attendance recorded for any event session yet.'
          : `Registration is ${reg.registration_status}; awaiting approval or attendance.`
    }

    await certRepo.upsertEligibility({
      registrationId: reg.registration_id,
      registrationSegmentId: null,
      eligibilityType: 'PARTICIPATION',
      eligible,
      reason,
      evaluatedByUserId: authUserId || null,
    })
    evaluatedCount += 1
    if (eligible) eligibleCount += 1

    for (const seg of reg.segments || []) {
      if (seg.position_rank && seg.position_rank >= 1 && seg.position_rank <= 3) {
        await certRepo.upsertEligibility({
          registrationId: reg.registration_id,
          registrationSegmentId: seg.registration_segment_id,
          eligibilityType: 'WINNER',
          eligible: true,
          reason: `Placed #${seg.position_rank} in ${seg.segment_name}.`,
          evaluatedByUserId: authUserId || null,
        })
        evaluatedCount += 1
        eligibleCount += 1
      }
    }
  }

  return {
    evaluated_count: evaluatedCount,
    eligible_count: eligibleCount,
  }
}

export async function listCertificates(eventId) {
  const event = await ensureEventExists(eventId)
  const rows = await certRepo.findCertificatesByEventId(eventId)
  return {
    event,
    certificates: rows.map((cert) => ({
      ...cert,
      download: buildDownloadAdapter(cert),
    })),
  }
}

export async function issueCertificate(eventId, payload) {
  await ensureEventExists(eventId)
  const input = validateCreateCertificateInput(payload)

  const ctx = await certRepo.findEligibilityWithContextById(eventId, input.eligibility_id)
  if (!ctx) {
    throw httpError(404, 'Eligibility record not found for this event.')
  }
  if (!ctx.eligible) {
    throw httpError(400, 'Cannot issue a certificate for an ineligible record.')
  }
  if (ctx.certificate_id) {
    throw httpError(409, 'A certificate record already exists for this eligibility entry.')
  }

  const derivedPosition =
    input.position_snapshot ||
    (ctx.position_rank ? `Rank #${ctx.position_rank}` : ctx.textual_result || null)

  try {
    const cert = await certRepo.createCertificateRecord({
      eventId,
      eligibilityId: ctx.eligibility_id,
      recipientNameSnapshot: ctx.recipient_name,
      eventNameSnapshot: ctx.event_name,
      segmentNameSnapshot: ctx.segment_name || null,
      positionSnapshot: derivedPosition,
      status: input.status,
    })
    return { ...cert, download: buildDownloadAdapter(cert) }
  } catch (error) {
    handlePgError(error)
  }
}

export async function setCertificateStatus(eventId, certificateId, status) {
  await ensureEventExists(eventId)
  const normalized = validateCertificateStatus(status)
  const updated = await certRepo.updateCertificateStatus(eventId, certificateId, normalized)
  if (!updated) {
    throw httpError(404, 'Certificate record not found.')
  }
  return { ...updated, download: buildDownloadAdapter(updated) }
}

export async function getCertificateDownload(eventId, certificateId) {
  await ensureEventExists(eventId)
  const cert = await certRepo.findCertificateById(eventId, certificateId)
  if (!cert) {
    throw httpError(404, 'Certificate record not found.')
  }
  return {
    certificate_id: cert.certificate_id,
    certificate_number: cert.certificate_number,
    status: cert.status,
    ...buildDownloadAdapter(cert),
  }
}

export async function getPortalCertificates(eventId, queryValue) {
  await ensureEventExists(eventId)
  const trimmed = String(queryValue || '').trim()
  if (!trimmed) {
    throw httpError(400, 'Please enter your registration number or email address.')
  }
  const result = await certRepo.findPortalCertificates(eventId, trimmed)
  if (!result) {
    throw httpError(404, 'No registration found matching that registration number or email.')
  }
  return {
    ...result,
    certificates: result.certificates.map((cert) => ({
      ...cert,
      download: buildDownloadAdapter(cert),
    })),
  }
}
