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

export const eventOperationsService = {
  // Events create / edit
  createEvent: (payload) => call(apiClient.post('/events', payload)),
  updateEvent: (eventId, payload) => call(apiClient.put(`/events/${eventId}`, payload)),

  // Segments lookup
  listSegments: (eventId) => call(apiClient.get(`/events/${eventId}/segments`)),

  // Sessions CRUD
  listSessions: (eventId) => call(apiClient.get(`/events/${eventId}/sessions`)),
  createSession: (eventId, payload) => call(apiClient.post(`/events/${eventId}/sessions`, payload)),
  updateSession: (eventId, sessionId, payload) =>
    call(apiClient.put(`/events/${eventId}/sessions/${sessionId}`, payload)),
  setSessionStatus: (eventId, sessionId, status) =>
    call(apiClient.patch(`/events/${eventId}/sessions/${sessionId}/status`, { status })),
  deleteSession: (eventId, sessionId) =>
    call(apiClient.delete(`/events/${eventId}/sessions/${sessionId}`)),

  // Staff Assignment
  listStaff: (eventId) => call(apiClient.get(`/events/${eventId}/staff`)),
  getStaffOptions: (eventId) => call(apiClient.get(`/events/${eventId}/staff/options`)),
  assignStaff: (eventId, payload) => call(apiClient.post(`/events/${eventId}/staff`, payload)),
  setStaffStatus: (eventId, eventStaffId, status) =>
    call(apiClient.patch(`/events/${eventId}/staff/${eventStaffId}/status`, { status })),

  // Attendance / check-in / check-out
  getSessionAttendance: (eventId, sessionId) =>
    call(apiClient.get(`/events/${eventId}/sessions/${sessionId}/attendance`)),
  checkIn: (eventId, sessionId, { registration_id, operator_user_id }) =>
    call(
      apiClient.post(`/events/${eventId}/sessions/${sessionId}/attendance/check-in`, {
        registration_id,
        operator_user_id: operator_user_id || null,
      }),
    ),
  checkOut: (eventId, sessionId, { registration_id, operator_user_id }) =>
    call(
      apiClient.post(`/events/${eventId}/sessions/${sessionId}/attendance/check-out`, {
        registration_id,
        operator_user_id: operator_user_id || null,
      }),
    ),
  setAttendanceStatus: (eventId, sessionId, registrationId, { status, operator_user_id }) =>
    call(
      apiClient.put(`/events/${eventId}/sessions/${sessionId}/attendance/${registrationId}`, {
        status,
        operator_user_id: operator_user_id || null,
      }),
    ),
}

export default eventOperationsService
