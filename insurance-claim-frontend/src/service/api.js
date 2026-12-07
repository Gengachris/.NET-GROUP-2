
const API_URL = import.meta.env.VITE_API_URL || '/api'

// Custom API error
export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

// Shared API request function
async function request(endpoint, options = {}) {
  const token = localStorage.getItem('insuranceClaimsToken')
  const headers = new Headers(options.headers)
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData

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

  const responseText = await response.text()
  let result = null

  if (responseText) {
    try {
      result = JSON.parse(responseText)
    } catch {
      result = responseText
    }
  }

  if (!response.ok) {
    let message = 'The request could not be completed.'
    let data = null

    if (typeof result === 'string') {
      message = result
    } else if (result && typeof result === 'object') {
      data = result
      message = result.message || result.title || message
    } else {
      message = response.statusText || message
    }

    throw new ApiError(message, response.status, data)
  }

  if (response.status === 204) {
    return null
  }

  return result
}

// AUTHENTICATION
function saveAuthenticationToken(result) {
  if (!result?.token) {
    throw new ApiError('The authentication response did not include a token.', 502, result)
  }

  localStorage.setItem('insuranceClaimsToken', result.token)
  return result
}

export async function login(userName, password, code) {
  localStorage.removeItem('insuranceClaimsToken')
  const result = await request('/Auth/login', {
    method: 'POST',
    body: JSON.stringify({ userName, password, ...(code ? { code } : {}) }),
  })

  if (!result?.authenticatorSetup) {
    saveAuthenticationToken(result)
  }

  return result
}

export async function confirmAuthenticator(userName, password, code) {
  const result = await request('/Auth/confirm', {
    method: 'POST',
    body: JSON.stringify({ userName, password, code }),
  })

  return saveAuthenticationToken(result)
}

export function logout() {
  localStorage.removeItem('insuranceClaimsToken')
  localStorage.removeItem('userId')
  localStorage.removeItem('userName')
  localStorage.removeItem('role')
  localStorage.removeItem('claimTrackLastActivity')
}

// EMPLOYEES
export async function getEmployees() {
  return request('/Employees')
}

export async function createEmployee(employee) {
  return request('/Employees', {
    method: 'POST',
    body: JSON.stringify(employee),
  })
}

export async function updateEmployee(id, employee) {
  return request(`/Employees/${id}`, {
    method: 'PUT',
    body: JSON.stringify(employee),
  })
}

export async function deleteEmployee(id) {
  return request(`/Employees/${id}`, {
    method: 'DELETE',
  })
}

// POLICYHOLDERS
export async function getPolicyHolders(searchTerm = '') {
  const query = searchTerm
    ? `?search=${encodeURIComponent(searchTerm)}`
    : ''

  return request(`/PolicyHolders${query}`)
}

export async function createPolicyHolder(policyholder) {
  return request('/PolicyHolders', {
    method: 'POST',
    body: JSON.stringify(policyholder),
  })
}

export async function updatePolicyHolder(id, policyholder) {
  return request(`/PolicyHolders/${id}`, {
    method: 'PUT',
    body: JSON.stringify(policyholder),
  })
}

export async function deletePolicyHolder(id) {
  return request(`/PolicyHolders/${id}`, {
    method: 'DELETE',
  })
}

// BRANCHES
export async function getBranches() {
  return request('/Branches')
}

export async function createBranch(branch) {
  return request('/Branches', {
    method: 'POST',
    body: JSON.stringify(branch),
  })
}

export async function updateBranch(id, branch) {
  return request(`/Branches/${id}`, {
    method: 'PUT',
    body: JSON.stringify(branch),
  })
}

export async function deleteBranch(id) {
  return request(`/Branches/${id}`, {
    method: 'DELETE',
  })
}

// ADJUSTERS
export async function getAdjusters(branchId) {
  const query = branchId === undefined || branchId === null
    ? ''
    : `?branchId=${encodeURIComponent(branchId)}`

  return request(`/Adjusters${query}`)
}

export async function createAdjuster(adjuster) {
  return request('/Adjusters', {
    method: 'POST',
    body: JSON.stringify(adjuster),
  })
}

export async function updateAdjuster(id, adjuster) {
  return request(`/Adjusters/${id}`, {
    method: 'PUT',
    body: JSON.stringify(adjuster),
  })
}

export async function deleteAdjuster(id) {
  return request(`/Adjusters/${id}`, {
    method: 'DELETE',
  })
}

export async function getAssignedClaims(adjusterId) {
  return request(`/Adjusters/${adjusterId}/claims`)
}

// CLAIMS
export async function getClaims(filters = {}) {
  const params = new URLSearchParams()
  const claimNumber = filters.claimNumber?.trim()

  if (filters.status) params.set('status', filters.status)
  if (claimNumber) params.set('claimNumber', claimNumber)
  if (filters.branchId) params.set('branchId', filters.branchId)

  const query = params.toString()
  return request(`/Claims${query ? `?${query}` : ''}`)
}

export async function getClaim(claimId) {
  return request(`/Claims/${claimId}`)
}

export async function getClaimNotes(claimId) {
  return request(`/Claims/${claimId}/notes`)
}

export async function getClaimEvidence(claimId) {
  return request(`/Claims/${claimId}/evidence`)
}

export async function getClaimHistory(claimId) {
  return request(`/Claims/${claimId}/history`)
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

export async function getEligiblePayments() {
  return request('/Payments/eligible')
}

export async function searchPayments(term) {
  return request(`/Payments/search?q=${encodeURIComponent(term)}`)
}

export async function getClaimPayments(claimId) {
  return request(`/Payments/claim/${claimId}`)
}

export async function recordPayment(claimId, payment) {
  return request(`/Payments/claim/${claimId}`, {
    method: 'POST',
    body: JSON.stringify(payment),
  })
}

export async function confirmPayment(paymentId, confirmation) {
  return request(`/Payments/${paymentId}/confirm`, {
    method: 'PUT',
    body: JSON.stringify(confirmation),
  })
}

export async function deletePayment(paymentId) {
  return request(`/Payments/${paymentId}`, { method: 'DELETE' })
}

export async function getPaymentReceipt(paymentId) {
  return request(`/Payments/${paymentId}/receipt`)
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

// DASHBOARD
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

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(
    `${API_URL}/Dashboard/csv${query ? `?${query}` : ''}`,
    { headers }
  )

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

// INVESTIGATIONS
export async function getInvestigations() {
  return request('/Investigations')
}

export async function saveInvestigation(claimId, investigation) {
  return request(`/Investigations/${claimId}`, {
    method: 'POST',
    body: JSON.stringify(investigation),
  })
}

export async function submitInvestigation(claimId, investigation) {
  return request(`/Investigations/${claimId}/submit`, {
    method: 'PUT',
    body: JSON.stringify(investigation),
  })
}

// NOTICES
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

// PUBLIC CLAIM STATUS
export async function lookupPublicClaim(details) {
  return request('/public/lookup', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}
