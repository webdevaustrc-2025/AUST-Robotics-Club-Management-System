import apiClient from '../../../shared-features/frontend/services/apiClient.js'

function parseApiError(err) {
  if (!err || !err.message) {
    return new Error('Something went wrong. Please try again.')
  }
  try {
    const parsed = JSON.parse(err.message)
    return new Error(parsed.error || 'Request failed.')
  } catch {
    return err
  }
}

async function call(promise) {
  try {
    return await promise
  } catch (err) {
    throw parseApiError(err)
  }
}

export const certificateService = {
  getEligibilityOverview: (eventId) => call(apiClient.get(`/events/${eventId}/certificates/eligibility`)),
  evaluateEligibility: (eventId) =>
    call(apiClient.post(`/events/${eventId}/certificates/eligibility/evaluate`, {})),
  saveEligibility: (eventId, payload) =>
    call(apiClient.post(`/events/${eventId}/certificates/eligibility`, payload)),

  listCertificates: (eventId) => call(apiClient.get(`/events/${eventId}/certificates`)),
  issueCertificate: (eventId, payload) => call(apiClient.post(`/events/${eventId}/certificates`, payload)),
  setCertificateStatus: (eventId, certificateId, status) =>
    call(apiClient.patch(`/events/${eventId}/certificates/${certificateId}/status`, { status })),
  getCertificateDownload: (eventId, certificateId) =>
    call(apiClient.get(`/events/${eventId}/certificates/${certificateId}/download`)),

  getPortalCertificates: (eventId, query) =>
    call(apiClient.get(`/events/${eventId}/portal/certificates?q=${encodeURIComponent(query)}`)),
}

export default certificateService
