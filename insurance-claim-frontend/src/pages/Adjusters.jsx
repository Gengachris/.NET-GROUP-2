
import { useEffect, useState } from 'react'
import './Adjusters.css'

import {
  getAdjusters,
  getEmployees,
  getBranches,
  getAssignedClaims,
  createAdjuster,
  updateAdjuster,
  deleteAdjuster,
} from '../services/api'

// Empty form used when creating a new adjuster.
const emptyForm = {
  userId: '',
  firstName: '',
  lastName: '',
  licenseNumber: '',
  email: '',
  phone: '',
  branchId: '',
  isActive: true,
}

function Adjusters() {
  // --------------------------------------------------
  // 1. STATE MANAGEMENT
  // --------------------------------------------------

  const [adjusters, setAdjusters] = useState([])
  const [users, setUsers] = useState([])
  const [branches, setBranches] = useState([])

  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [selectedAdjuster, setSelectedAdjuster] = useState(null)
  const [message, setMessage] = useState('')

  // Only Administrators can create, edit or delete.
  const userRole = localStorage.getItem('role')
  const isAdmin = userRole === 'Administrator'

  // --------------------------------------------------
  // 2. LOAD REAL DATABASE RECORDS
  // --------------------------------------------------

  async function loadData() {
    setLoading(true)

    try {
      // Load adjusters and branches.
      // Only Administrators can access the Employees API.
      const [adjusterData, branchData, employeeData] =
        await Promise.all([
          getAdjusters(),
          getBranches(),
          isAdmin ? getEmployees() : Promise.resolve([]),
        ])

      setBranches(branchData || [])
      setUsers(employeeData || [])

      // Load assigned claims for every adjuster.
      const enrichedAdjusters = await Promise.all(
        (adjusterData || []).map(async adjuster => {
          let claims = []

          try {
            claims = await getAssignedClaims(adjuster.adjusterId)
          } catch {
            claims = []
          }

          const user = (employeeData || []).find(
            item => item.userId === adjuster.userId
          )

          const branch = (branchData || []).find(
            item => item.branchId === adjuster.branchId
          )

          return {
            ...adjuster,
            userName: user?.userName || `User ${adjuster.userId}`,
            branchName: branch?.branchName || `Branch ${adjuster.branchId}`,
            claims: claims || [],
          }
        })
      )

      setAdjusters(enrichedAdjusters)

      // Refresh the selected details if the record still exists.
      setSelectedAdjuster(previous => {
        if (!previous) return null

        return enrichedAdjusters.find(
          item => item.adjusterId === previous.adjusterId
        ) || null
      })
    } catch (error) {
      setMessage(error.message || 'Unable to load adjusters.')
    } finally {
      setLoading(false)
    }
  }

  // Load database records when the page opens.
  useEffect(() => {
    loadData()
  }, [])

  // --------------------------------------------------
  // 3. FORM INPUT HANDLING
  // --------------------------------------------------

  function handleChange(event) {
    const { name, value, type, checked } = event.target

    setFormData(previous => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  // --------------------------------------------------
  // 4. AVAILABLE USER OPTIONS
  // Only active Claims Adjuster accounts that are not
  // assigned to another adjuster can be selected.
  // --------------------------------------------------

  const availableUsers = users.filter(user => {
    const alreadyAssigned = adjusters.some(
      adjuster =>
        adjuster.userId === user.userId &&
        adjuster.adjusterId !== editingId
    )

    return (
      user.isActive &&
      user.roleName === 'Claims Adjuster' &&
      !alreadyAssigned
    )
  })

  // --------------------------------------------------
  // 5. AVAILABLE BRANCH OPTIONS
  // --------------------------------------------------

  const availableBranches = branches.filter(
    branch => branch.isActive
  )

  // --------------------------------------------------
  // 6. OPEN ADD FORM
  // --------------------------------------------------

  function handleAdd() {
    setFormData(emptyForm)
    setEditingId(null)
    setSelectedAdjuster(null)
    setMessage('')
    setShowForm(true)
  }

  // --------------------------------------------------
  // 7. CLOSE FORM
  // --------------------------------------------------

  function closeForm() {
    setShowForm(false)
    setFormData(emptyForm)
    setEditingId(null)
  }

  // --------------------------------------------------
  // 8. FORM VALIDATION
  // --------------------------------------------------

  function validateForm() {
    if (!formData.userId) {
      return 'Please select an active Claims Adjuster user.'
    }

    if (!formData.firstName.trim()) {
      return 'Please enter the first name.'
    }

    if (!formData.lastName.trim()) {
      return 'Please enter the last name.'
    }

    if (!formData.licenseNumber.trim()) {
      return 'Please enter the license number.'
    }

    if (!formData.branchId) {
      return 'Please select an active branch.'
    }

    const duplicateLicense = adjusters.some(
      adjuster =>
        adjuster.licenseNumber.toLowerCase() ===
          formData.licenseNumber.trim().toLowerCase() &&
        adjuster.adjusterId !== editingId
    )

    if (duplicateLicense) {
      return 'This license number is already registered.'
    }

    const selectedUser = users.find(
      user => user.userId === Number(formData.userId)
    )

    if (
      !selectedUser ||
      !selectedUser.isActive ||
      selectedUser.roleName !== 'Claims Adjuster'
    ) {
      return 'Please select a valid active Claims Adjuster user.'
    }

    const selectedBranch = branches.find(
      branch => branch.branchId === Number(formData.branchId)
    )

    if (!selectedBranch || !selectedBranch.isActive) {
      return 'Please select a valid active branch.'
    }

    return ''
  }

  // --------------------------------------------------
  // 9. SAVE OR UPDATE ADJUSTER THROUGH THE API
  // --------------------------------------------------

  async function handleSubmit(event) {
    event.preventDefault()

    const validationError = validateForm()

    if (validationError) {
      setMessage(validationError)
      return
    }

    const adjusterData = {
      userId: Number(formData.userId),
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      licenseNumber: formData.licenseNumber.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      branchId: Number(formData.branchId),
      isActive: formData.isActive,
    }

    try {
      if (editingId !== null) {
        await updateAdjuster(editingId, adjusterData)
      } else {
        await createAdjuster(adjusterData)
      }

      closeForm()
      setSelectedAdjuster(null)

      await loadData()

      setMessage(
        editingId !== null
          ? 'Adjuster updated successfully.'
          : 'Adjuster added successfully.'
      )
    } catch (error) {
      setMessage(error.message || 'Unable to save adjuster.')
    }
  }

  // --------------------------------------------------
  // 10. EDIT ADJUSTER
  // --------------------------------------------------

  function handleEdit(adjuster) {
    setFormData({
      userId: String(adjuster.userId),
      firstName: adjuster.firstName,
      lastName: adjuster.lastName,
      licenseNumber: adjuster.licenseNumber,
      email: adjuster.email || '',
      phone: adjuster.phone || '',
      branchId: String(adjuster.branchId),
      isActive: adjuster.isActive,
    })

    setEditingId(adjuster.adjusterId)
    setSelectedAdjuster(null)
    setMessage('')
    setShowForm(true)
  }

  // --------------------------------------------------
  // 11. VIEW ADJUSTER
  // --------------------------------------------------

  function handleView(adjuster) {
    setSelectedAdjuster(adjuster)
    setShowForm(false)
    setMessage('')
  }

  // --------------------------------------------------
  // 12. DELETE ADJUSTER THROUGH THE API
  // The backend prevents deletion when claims or
  // investigations are assigned.
  // --------------------------------------------------

  async function handleDelete(adjuster) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${adjuster.firstName} ${adjuster.lastName}?`
    )

    if (!confirmed) return

    try {
      await deleteAdjuster(adjuster.adjusterId)

      setSelectedAdjuster(null)
      await loadData()

      setMessage('Adjuster deleted successfully.')
    } catch (error) {
      setMessage(error.message || 'Unable to delete adjuster.')
    }
  }

  // --------------------------------------------------
  // 13. SEARCH ADJUSTERS
  // --------------------------------------------------

  const filteredAdjusters = adjusters.filter(adjuster =>
    [
      adjuster.firstName,
      adjuster.lastName,
      adjuster.userName,
      adjuster.licenseNumber,
      adjuster.email,
      adjuster.branchName,
    ]
      .join(' ')
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  )

  // --------------------------------------------------
  // 14. DISPLAY THE ADJUSTERS PAGE
  // --------------------------------------------------

  return (
    <div className="adjusters-page">

      {/* Page title and Add Adjuster button */}
      <div className="adjusters-header">
        <div>
          <h1>Adjusters Management</h1>
          <p>Manage insurance claims adjusters and their assignments.</p>
        </div>

        {isAdmin && (
          <button
            className="add-adjuster-button"
            onClick={handleAdd}
          >
            + Add Adjuster
          </button>
        )}
      </div>

      {/* Success and error messages */}
      {message && (
        <div className="adjuster-message" role="status">
          {message}
        </div>
      )}

      {/* Search input */}
      <div className="adjusters-search">
        <input
          type="text"
          placeholder="Search by name, username, license, branch or email..."
          value={searchTerm}
          onChange={event => setSearchTerm(event.target.value)}
          aria-label="Search adjusters"
        />
      </div>

      {/* Add and Edit form */}
      {showForm && isAdmin && (
        <div className="adjuster-form-container">
          <h2>
            {editingId !== null ? 'Edit Adjuster' : 'Add New Adjuster'}
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="adjuster-form-grid">

              <div className="adjuster-form-group">
                <label htmlFor="userId">Claims Adjuster User *</label>

                <select
                  id="userId"
                  name="userId"
                  value={formData.userId}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select an adjuster user</option>

                  {availableUsers.map(user => (
                    <option key={user.userId} value={user.userId}>
                      {user.userName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="adjuster-form-group">
                <label htmlFor="firstName">First Name *</label>
                <input
                  id="firstName"
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  placeholder="Enter first name"
                  required
                />
              </div>

              <div className="adjuster-form-group">
                <label htmlFor="lastName">Last Name *</label>
                <input
                  id="lastName"
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder="Enter last name"
                  required
                />
              </div>

              <div className="adjuster-form-group">
                <label htmlFor="licenseNumber">License Number *</label>
                <input
                  id="licenseNumber"
                  type="text"
                  name="licenseNumber"
                  value={formData.licenseNumber}
                  onChange={handleChange}
                  placeholder="e.g. ADJ-1003"
                  required
                />
              </div>

              <div className="adjuster-form-group">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter email address"
                />
              </div>

              <div className="adjuster-form-group">
                <label htmlFor="phone">Phone</label>
                <input
                  id="phone"
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Enter phone number"
                />
              </div>

              <div className="adjuster-form-group">
                <label htmlFor="branchId">Assigned Branch *</label>

                <select
                  id="branchId"
                  name="branchId"
                  value={formData.branchId}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select a branch</option>

                  {availableBranches.map(branch => (
                    <option key={branch.branchId} value={branch.branchId}>
                      {branch.branchName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="adjuster-form-group adjuster-status-group">
                <label htmlFor="isActive">
                  <input
                    id="isActive"
                    type="checkbox"
                    name="isActive"
                    checked={formData.isActive}
                    onChange={handleChange}
                  />
                  Active Adjuster
                </label>
              </div>

            </div>

            <div className="adjuster-form-buttons">
              <button
                type="submit"
                className="save-adjuster-button"
              >
                {editingId !== null ? 'Update Adjuster' : 'Save Adjuster'}
              </button>

              <button
                type="button"
                className="cancel-adjuster-button"
                onClick={closeForm}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Adjusters records table */}
      <div className="adjusters-table-container">
        <table className="adjusters-table">
          <thead>
            <tr>
              <th>Full Name</th>
              <th>Username</th>
              <th>License Number</th>
              <th>Branch</th>
              <th>Email</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="adjuster-empty">
                  Loading adjusters...
                </td>
              </tr>
            ) : filteredAdjusters.length > 0 ? (
              filteredAdjusters.map(adjuster => (
                <tr key={adjuster.adjusterId}>
                  <td>
                    {adjuster.firstName} {adjuster.lastName}
                  </td>

                  <td>{adjuster.userName}</td>
                  <td>{adjuster.licenseNumber}</td>
                  <td>{adjuster.branchName}</td>
                  <td>{adjuster.email || '-'}</td>

                  <td>
                    <span
                      className={
                        adjuster.isActive
                          ? 'adjuster-status active'
                          : 'adjuster-status inactive'
                      }
                    >
                      {adjuster.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>

                  <td className="adjuster-actions">
                    <button
                      className="view-adjuster-button"
                      onClick={() => handleView(adjuster)}
                    >
                      View
                    </button>

                    {isAdmin && (
                      <>
                        <button
                          className="edit-adjuster-button"
                          onClick={() => handleEdit(adjuster)}
                        >
                          Edit
                        </button>

                        <button
                          className="delete-adjuster-button"
                          onClick={() => handleDelete(adjuster)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="7" className="adjuster-empty">
                  No adjusters found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Selected adjuster's details and assigned claims */}
      {selectedAdjuster && (
        <div className="adjuster-details-container">

          <div className="adjuster-details-header">
            <h2>Adjuster Details</h2>

            <button
              className="close-adjuster-details"
              onClick={() => setSelectedAdjuster(null)}
            >
              Close
            </button>
          </div>

          <div className="adjuster-details-grid">
            <p>
              <strong>Full Name:</strong>{' '}
              {selectedAdjuster.firstName} {selectedAdjuster.lastName}
            </p>

            <p>
              <strong>Username:</strong> {selectedAdjuster.userName}
            </p>

            <p>
              <strong>License Number:</strong>{' '}
              {selectedAdjuster.licenseNumber}
            </p>

            <p>
              <strong>Branch:</strong> {selectedAdjuster.branchName}
            </p>

            <p>
              <strong>Email:</strong> {selectedAdjuster.email || '-'}
            </p>

            <p>
              <strong>Phone:</strong> {selectedAdjuster.phone || '-'}
            </p>

            <p>
              <strong>Status:</strong>{' '}
              {selectedAdjuster.isActive ? 'Active' : 'Inactive'}
            </p>
          </div>

          <div className="assigned-claims-section">
            <h3>Assigned Claims</h3>

            {selectedAdjuster.claims &&
            selectedAdjuster.claims.length > 0 ? (
              <div className="assigned-claims-table-container">
                <table className="assigned-claims-table">
                  <thead>
                    <tr>
                      <th>Claim Number</th>
                      <th>Status</th>
                      <th>Claim Amount</th>
                    </tr>
                  </thead>

                  <tbody>
                    {selectedAdjuster.claims.map((claim, index) => (
                      <tr key={`${claim.claimNumber}-${index}`}>
                        <td>{claim.claimNumber}</td>
                        <td>{claim.status}</td>
                        <td>
                          {Number(claim.claimAmount).toLocaleString()} RWF
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="no-assigned-claims">
                No claims are currently assigned to this adjuster.
              </p>
            )}
          </div>
        </div>
      )}

    </div>
  )
}

export default Adjusters
