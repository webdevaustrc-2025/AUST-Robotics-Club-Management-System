const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'

/** Normalises the shared `{ error: { code, message, details } }` response shape. */
async function toError(response) {
  const body = await response.text()

  try {
    const parsed = JSON.parse(body)
    const message = parsed?.error?.message
    if (message) {
      const error = new Error(message)
      error.code = parsed.error.code
      error.details = parsed.error.details
      error.status = response.status
      return error
    }
  } catch {
    // Fall through to the raw body below.
  }

  return new Error(body || `Request failed with status ${response.status}`)
}

async function request(path, options = {}) {
  const { headers, ...rest } = options
  const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData

  const response = await fetch(`${baseUrl}${path}`, {
    credentials: 'include',
    ...rest,
    // For FormData the browser must set the multipart boundary itself, so we
    // deliberately omit Content-Type for those requests.
    headers: { ...(isFormData ? {} : { 'Content-Type': 'application/json' }), ...headers },
  })

  if (!response.ok) {
    throw await toError(response)
  }

  const contentType = response.headers.get('content-type')
  return contentType && contentType.includes('application/json') ? response.json() : null
}

const apiClient = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body: JSON.stringify(body) }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body: JSON.stringify(body) }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body: JSON.stringify(body) }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
  upload: (path, formData, options) => request(path, { ...options, method: 'POST', body: formData }),
}

export default apiClient
