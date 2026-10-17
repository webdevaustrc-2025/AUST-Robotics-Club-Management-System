import apiClient from '../../../shared-features/frontend/services/apiClient.js'

const BASE = '/administration/forms'

/**
 * Administration form API calls.
 * The backend owns validation and persistence; this layer only normalises
 * request and response shapes for the Administration frontend.
 */

async function unwrap(promise) {
  const { data } = await promise
  return data
}

/** Reads the API error message out of the shared client error. */
export function getErrorMessage(error) {
  return error?.message || 'The request could not be completed.'
}

/** The shareable applicant URL for a published form. */
export function getPublicUrl(formKey) {
  return `${window.location.origin}/apply/${encodeURIComponent(formKey)}`
}

export const formService = {
  list: () => unwrap(apiClient.get(BASE)),
  get: (formKey) => unwrap(apiClient.get(`${BASE}/${encodeURIComponent(formKey)}`)),

  create: (payload) => unwrap(apiClient.post(BASE, payload)),

  updateMetadata: (formKey, payload) =>
    unwrap(apiClient.put(`${BASE}/${encodeURIComponent(formKey)}`, payload)),

  saveDefinition: (formKey, payload) =>
    unwrap(apiClient.put(`${BASE}/${encodeURIComponent(formKey)}/definition`, payload)),

  duplicate: (formKey) => unwrap(apiClient.post(`${BASE}/${encodeURIComponent(formKey)}/duplicate`)),

  publish: (formKey) => unwrap(apiClient.post(`${BASE}/${encodeURIComponent(formKey)}/publish`)),

  unpublish: (formKey) => unwrap(apiClient.post(`${BASE}/${encodeURIComponent(formKey)}/unpublish`)),

  /** Public fill endpoints — no authentication required on the backend. */
  getPublic: (formKey) => unwrap(apiClient.get(`${BASE}/${encodeURIComponent(formKey)}/public`)),

  /** Administration responses hub — form overview + submissions with answers. */
  getResponses: (formKey) =>
    unwrap(apiClient.get(`${BASE}/${encodeURIComponent(formKey)}/responses`)),

  submitPublic: (formKey, payload) =>
    unwrap(apiClient.post(`${BASE}/${encodeURIComponent(formKey)}/submissions`, payload)),

  /**
   * Uploads one attachment through the shared file API and returns the stored
   * metadata (`{ file_id, original_name, public_url, ... }`). Form answers then
   * persist only the `file_id`.
   */
  uploadFile: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return unwrap(apiClient.upload('/shared/files', formData))
  },

  setStatuses: (formIds, status) =>
    unwrap(apiClient.patch(`${BASE}/status`, { form_ids: formIds, status })),

  remove: (formKey) => unwrap(apiClient.delete(`${BASE}/${encodeURIComponent(formKey)}`)),
}

export default formService