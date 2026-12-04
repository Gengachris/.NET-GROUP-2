const API_URL = import.meta.env.VITE_API_URL || '/api'

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('insuranceClaimsToken')
  const headers = new Headers(options.headers)
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData

  if (!headers.has('Content-Type') && options.body !== undefined && !isFormData) {
    headers.set('Content-Type', 'application/json')
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    let message = 'The request could not be completed.'
    let data = null

    try {
      data = await response.json()
      message = data.message || message
    } catch {
      message = response.statusText || message
    }

    throw new ApiError(message, response.status, data)
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

export async function login(userName, password) {
  const result = await request('/Auth/login', {
    method: 'POST',
    body: JSON.stringify({ userName, password }),
  })

  localStorage.setItem('insuranceClaimsToken', result.token)
  return result
}

export function logout() {
  localStorage.removeItem('insuranceClaimsToken')
}

export async function getClaim(claimId) {
  return request(`/Claims/${claimId}`)
}

function dashboardQuery(filters = {}) {
  const params = new URLSearchParams()
  if (filters.status) params.set('status', filters.status)
  if (filters.branchId) params.set('branchId', filters.branchId)
  if (filters.late) params.set('late', 'true')
  return params.toString()
}

export function getDashboardSummary(filters = {}) {
  const query = dashboardQuery(filters)
  return request(`/Dashboard${query ? `?${query}` : ''}`)
}

export async function downloadDashboardCsv(filters = {}) {
  const query = dashboardQuery(filters)
  const token = localStorage.getItem('insuranceClaimsToken')
  const headers = new Headers()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${API_URL}/Dashboard/csv${query ? `?${query}` : ''}`, {
    headers,
  })

  if (!response.ok) {
    let message = 'The request could not be completed.'
    let data = null
    try {
      data = await response.json()
      message = data.message || message
    } catch {
      message = response.statusText || message
    }
    throw new ApiError(message, response.status, data)
  }

  return response.blob()
}

export async function getClaimCover(claimId) {
  return request(`/Claims/${claimId}/cover`)
}

export async function registerClaim(claim) {
  return request('/Claims', {
    method: 'POST',
    body: JSON.stringify(claim),
  })
}

export async function updateClaimStatus(claimId, status) {
  return request(`/Claims/${claimId}/status`, {
    method: 'PUT',
    body: JSON.stringify(status),
  })
}

export async function saveInvestigation(claimId, investigation) {
  return request(`/Investigations/${claimId}`, {
    method: 'POST',
    body: JSON.stringify(investigation),
  })
}

export async function addClaimNote(claimId, note) {
  return request(`/Claims/${claimId}/notes`, {
    method: 'POST',
    body: JSON.stringify(note),
  })
}

export async function uploadEvidence(claimId, file) {
  const formData = new FormData()
  formData.append('file', file)

  return request(`/Claims/${claimId}/evidence`, {
    method: 'POST',
    body: formData,
  })
}

export async function assignClaimAdjuster(claimId, assignment) {
  return request(`/Claims/${claimId}/adjuster`, {
    method: 'PUT',
    body: JSON.stringify(assignment),
  })
}

export async function approveClaim(claimId, approval) {
  return request(`/Claims/${claimId}/approve`, {
    method: 'PUT',
    body: JSON.stringify(approval),
  })
}

export async function submitInvestigation(claimId, investigation) {
  return request(`/Investigations/${claimId}/submit`, {
    method: 'PUT',
    body: JSON.stringify(investigation),
  })
}

export async function getNotices() {
  return request('/Notices')
}

export async function getUnreadNoticeCount() {
  return request('/Notices/unread')
}

export async function markNoticeAsRead(noticeId) {
  return request(`/Notices/${noticeId}/read`, {
    method: 'PUT',
  })
}

export async function getEmployees() {
  return request('/Employees')
}

export async function getPolicyHolders() {
  return request('/PolicyHolders')
}

export async function getBranches() {
  return request('/Branches')
}
