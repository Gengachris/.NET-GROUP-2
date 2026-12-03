
// Base address of our Insurance Claims backend API.
const API_URL = import.meta.env.VITE_API_URL || '/api'

// ======================================================
// SHARED API REQUEST FUNCTION
// All API requests pass through this function.
// It automatically adds the login token and handles errors.
// ======================================================

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('insuranceClaimsToken')
  const headers = new Headers(options.headers)

  // Add JSON content type when sending JSON data.
  // FormData is excluded because the browser sets its content type.
  if (
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type') &&
    options.body !== undefined
  ) {
    headers.set('Content-Type', 'application/json')
  }

  // Add the login token for protected API requests.
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  // Send the request to the backend.
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  })

  // Read the response body only once.
  const responseText = await response.text()

  // Try to convert the response into JSON.
  // If it is plain text, keep it as text.
  let result = null

  if (responseText) {
    try {
      result = JSON.parse(responseText)
    } catch {
      result = responseText
    }
  }

  // Handle unsuccessful requests.
  if (!response.ok) {
    let message = 'The request could not be completed.'

    if (typeof result === 'string') {
      message = result
    } else if (result && typeof result === 'object') {
      message =
        result.message ||
        result.title ||
        message
    }

    throw new Error(message)
  }

  // A 204 response means the request succeeded
  // but the backend has no content to return.
  if (response.status === 204) {
    return null
  }

  return result
}


// ======================================================
// AUTHENTICATION
// Login and logout functions.
// ======================================================

// Logs a staff member into the system.
export async function login(userName, password) {
  const result = await request('/Auth/login', {
    method: 'POST',
    body: JSON.stringify({ userName, password }),
  })

  localStorage.setItem('insuranceClaimsToken', result.token)

  return result
}

// Logs the current user out.
export function logout() {
  localStorage.removeItem('insuranceClaimsToken')
}


// ======================================================
// EMPLOYEES
// Create, read, update and delete employees.
// ======================================================

// Gets all employees from the database.
export async function getEmployees() {
  return request('/Employees')
}

// Creates a new employee.
export async function createEmployee(employee) {
  return request('/Employees', {
    method: 'POST',
    body: JSON.stringify(employee),
  })
}

// Updates an existing employee.
export async function updateEmployee(id, employee) {
  return request(`/Employees/${id}`, {
    method: 'PUT',
    body: JSON.stringify(employee),
  })
}

// Deletes an employee.
export async function deleteEmployee(id) {
  return request(`/Employees/${id}`, {
    method: 'DELETE',
  })
}

// ======================================================
// POLICYHOLDERS
// Create, read, update and delete policyholders.
// ======================================================

// Gets all policyholders.
// A search term can optionally be supplied.
export async function getPolicyHolders(searchTerm = '') {
  const query = searchTerm
    ? `?search=${encodeURIComponent(searchTerm)}`
    : ''

  return request(`/PolicyHolders${query}`)
}

// Registers a new policyholder.
export async function createPolicyHolder(policyholder) {
  return request('/PolicyHolders', {
    method: 'POST',
    body: JSON.stringify(policyholder),
  })
}

// Updates an existing policyholder.
export async function updatePolicyHolder(id, policyholder) {
  return request(`/PolicyHolders/${id}`, {
    method: 'PUT',
    body: JSON.stringify(policyholder),
  })
}

// Deletes a policyholder.
export async function deletePolicyHolder(id) {
  return request(`/PolicyHolders/${id}`, {
    method: 'DELETE',
  })
}


// ======================================================
// BRANCHES
// Create, read, update and delete branches.
// ======================================================

// Gets all branches from the database.
export async function getBranches() {
  return request('/Branches')
}

// Adds a new branch.
export async function createBranch(branch) {
  return request('/Branches', {
    method: 'POST',
    body: JSON.stringify(branch),
  })
}

// Updates an existing branch.
export async function updateBranch(id, branch) {
  return request(`/Branches/${id}`, {
    method: 'PUT',
    body: JSON.stringify(branch),
  })
}

// Deletes a branch.
export async function deleteBranch(id) {
  return request(`/Branches/${id}`, {
    method: 'DELETE',
  })
}



// ======================================================
// ADJUSTERS
// Create, read, update, delete and view assigned claims.
// ======================================================

// Gets all adjusters from the database.
export async function getAdjusters() {
  return request('/Adjusters')
}

// Adds a new adjuster.
export async function createAdjuster(adjuster) {
  return request('/Adjusters', {
    method: 'POST',
    body: JSON.stringify(adjuster),
  })
}

// Updates an existing adjuster.
export async function updateAdjuster(id, adjuster) {
  return request(`/Adjusters/${id}`, {
    method: 'PUT',
    body: JSON.stringify(adjuster),
  })
}

// Deletes an adjuster.
export async function deleteAdjuster(id) {
  return request(`/Adjusters/${id}`, {
    method: 'DELETE',
  })
}

// Gets the claims assigned to an adjuster.
export async function getAssignedClaims(adjusterId) {
  return request(`/Adjusters/${adjusterId}/claims`)
}



// ======================================================
// CLAIMS
// ======================================================

// Gets one claim using its ID.
export async function getClaim(claimId) {
  return request(`/Claims/${claimId}`)
}

// Gets the cover information for a claim.
export async function getClaimCover(claimId) {
  return request(`/Claims/${claimId}/cover`)
}

// Registers a new claim.
export async function registerClaim(claim) {
  return request('/Claims', {
    method: 'POST',
    body: JSON.stringify(claim),
  })
}

// Updates the status of a claim.
export async function updateClaimStatus(claimId, status) {
  return request(`/Claims/${claimId}/status`, {
    method: 'PUT',
    body: JSON.stringify(status),
  })
}

// Assigns an adjuster to a claim.
export async function assignClaimAdjuster(claimId, assignment) {
  return request(`/Claims/${claimId}/adjuster`, {
    method: 'PUT',
    body: JSON.stringify(assignment),
  })
}

// Approves a claim.
export async function approveClaim(claimId, approval) {
  return request(`/Claims/${claimId}/approve`, {
    method: 'PUT',
    body: JSON.stringify(approval),
  })
}

// Adds a note to a claim.
export async function addClaimNote(claimId, note) {
  return request(`/Claims/${claimId}/notes`, {
    method: 'POST',
    body: JSON.stringify(note),
  })
}

// Uploads evidence for a claim.
export async function uploadEvidence(claimId, file) {
  const formData = new FormData()
  formData.append('file', file)

  return request(`/Claims/${claimId}/evidence`, {
    method: 'POST',
    body: formData,
  })
}


// ======================================================
// INVESTIGATIONS
// ======================================================

// Saves investigation information.
export async function saveInvestigation(claimId, investigation) {
  return request(`/Investigations/${claimId}`, {
    method: 'POST',
    body: JSON.stringify(investigation),
  })
}

// Submits an investigation.
export async function submitInvestigation(claimId, investigation) {
  return request(`/Investigations/${claimId}/submit`, {
    method: 'PUT',
    body: JSON.stringify(investigation),
  })
}


// ======================================================
// NOTICES
// ======================================================

// Gets all notices.
export async function getNotices() {
  return request('/Notices')
}

// Gets the number of unread notices.
export async function getUnreadNoticeCount() {
  return request('/Notices/unread')
}

// Marks a notice as read.
export async function markNoticeAsRead(noticeId) {
  return request(`/Notices/${noticeId}/read`, {
    method: 'PUT',
  })
}


// Checks a claim's public status using the details supplied by the visitor.
export async function lookupPublicClaim(details) {
  return request('/public/lookup', {
    method: 'POST',
    body: JSON.stringify(details),
  })
}
