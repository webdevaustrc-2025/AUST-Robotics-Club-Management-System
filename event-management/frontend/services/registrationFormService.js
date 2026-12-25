import apiClient from '../../../shared-features/frontend/services/apiClient.js'

function parseApiError(err) {
  if (!err || !err.message) {
    return new Error('Something went wrong. Please try again.')
  }
  try {
    const parsed = JSON.parse(err.message)
    const wrapped = new Error(parsed.error || 'Request failed.')
    if (parsed.details) wrapped.details = parsed.details
    return wrapped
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

export const registrationFormService = {
  // Events
  listEvents: () => call(apiClient.get('/events')),
  getEvent: (eventId) => call(apiClient.get(`/events/${eventId}`)),

  // Admin Form Builder
  getForm: (eventId) => call(apiClient.get(`/events/${eventId}/registration-form`)),
  createField: (eventId, payload) =>
    call(apiClient.post(`/events/${eventId}/registration-form/fields`, payload)),
  updateField: (eventId, fieldId, payload) =>
    call(apiClient.put(`/events/${eventId}/registration-form/fields/${fieldId}`, payload)),
  setFieldStatus: (eventId, fieldId, status) =>
    call(apiClient.patch(`/events/${eventId}/registration-form/fields/${fieldId}/status`, { status })),
  deleteField: (eventId, fieldId) =>
    call(apiClient.delete(`/events/${eventId}/registration-form/fields/${fieldId}`)),
  reorderFields: (eventId, items) =>
    call(apiClient.put(`/events/${eventId}/registration-form/fields/reorder`, { items })),

  // Field Options
  addOption: (eventId, fieldId, payload) =>
    call(apiClient.post(`/events/${eventId}/registration-form/fields/${fieldId}/options`, payload)),
  updateOption: (eventId, fieldId, optionId, payload) =>
    call(
      apiClient.put(
        `/events/${eventId}/registration-form/fields/${fieldId}/options/${optionId}`,
        payload,
      ),
    ),
  setOptionStatus: (eventId, fieldId, optionId, active) =>
    call(
      apiClient.patch(
        `/events/${eventId}/registration-form/fields/${fieldId}/options/${optionId}/status`,
        { active },
      ),
    ),
  reorderOptions: (eventId, fieldId, items) =>
    call(
      apiClient.put(`/events/${eventId}/registration-form/fields/${fieldId}/options/reorder`, {
        items,
      }),
    ),
  deleteOption: (eventId, fieldId, optionId) =>
    call(
      apiClient.delete(
        `/events/${eventId}/registration-form/fields/${fieldId}/options/${optionId}`,
      ),
    ),

  // Participant Registration & Submissions
  getPublicForm: (eventId) => call(apiClient.get(`/events/${eventId}/registration-form/public`)),
  submitRegistration: (eventId, payload) =>
    call(apiClient.post(`/events/${eventId}/registrations`, payload)),
  listSubmissions: (eventId) => call(apiClient.get(`/events/${eventId}/registration-answers`)),
}

export default registrationFormService
