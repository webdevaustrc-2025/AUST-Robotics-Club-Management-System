import * as service from '../services/certificateService.js'

function parseId(value, name = 'id') {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error(`Invalid ${name}.`)
    err.statusCode = 400
    throw err
  }
  return id
}

function handleError(res, error) {
  const status = error.statusCode || 500
  if (status >= 500) {
    console.error('[EventCertificateError]', error)
  }
  res.status(status).json({
    error: status >= 500 ? 'Internal server error.' : error.message,
  })
}

function getAuthUserId(req) {
  return req.user?.user_id || null
}

export async function getEligibilityOverview(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const data = await service.getEligibilityOverview(eventId)
    res.json(data)
  } catch (error) {
    handleError(res, error)
  }
}

export async function saveEligibility(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const eligibility = await service.saveEligibility(eventId, req.body || {}, {
      authUserId: getAuthUserId(req),
    })
    res.status(201).json({ eligibility })
  } catch (error) {
    handleError(res, error)
  }
}

export async function evaluateEventEligibility(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const summary = await service.evaluateEventEligibility(eventId, {
      authUserId: getAuthUserId(req),
    })
    res.json(summary)
  } catch (error) {
    handleError(res, error)
  }
}

export async function listCertificates(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const data = await service.listCertificates(eventId)
    res.json(data)
  } catch (error) {
    handleError(res, error)
  }
}

export async function issueCertificate(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const certificate = await service.issueCertificate(eventId, req.body || {})
    res.status(201).json({ certificate })
  } catch (error) {
    handleError(res, error)
  }
}

export async function setCertificateStatus(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const certificateId = parseId(req.params.certificateId, 'certificateId')
    const certificate = await service.setCertificateStatus(eventId, certificateId, req.body?.status)
    res.json({ certificate })
  } catch (error) {
    handleError(res, error)
  }
}

export async function getCertificateDownload(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const certificateId = parseId(req.params.certificateId, 'certificateId')
    const download = await service.getCertificateDownload(eventId, certificateId)
    res.json(download)
  } catch (error) {
    handleError(res, error)
  }
}

export async function getPortalCertificates(req, res) {
  try {
    const eventId = parseId(req.params.eventId, 'eventId')
    const data = await service.getPortalCertificates(eventId, req.query?.q)
    res.json(data)
  } catch (error) {
    handleError(res, error)
  }
}
