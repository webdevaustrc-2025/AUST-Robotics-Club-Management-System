const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api'

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    credentials: 'include',
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })

  if (!response.ok) {
    const rawText = await response.text()
    let parsed = null
    try {
      parsed = JSON.parse(rawText)
    } catch {
      // Non-JSON response
    }
    const message = parsed?.error?.message || parsed?.message || rawText || `Request failed with status ${response.status}`
    const error = new Error(message)
    error.status = response.status
    error.code = parsed?.error?.code
    error.details = parsed?.error?.details
    throw error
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
}

export default apiClient
