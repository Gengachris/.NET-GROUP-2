
import { useEffect, useState } from 'react'
import {
  getBranches,
  createBranch,
  updateBranch,
  deleteBranch,
} from '../services/api'
import './Branches.css'

// Empty form used when adding a new branch.
const emptyForm = {
  branchNumber: '',
  branchName: '',
  location: '',
  phone: '',
  email: '',
  isActive: true,
}

function Branches() {
  // Stores real branch records loaded from the backend.
  const [branches, setBranches] = useState([])

  // Stores the text entered in the search field.
  const [searchTerm, setSearchTerm] = useState('')

  // Controls whether the Add/Edit form is displayed.
  const [showForm, setShowForm] = useState(false)

  // Stores the information entered in the form.
  const [formData, setFormData] = useState(emptyForm)

  // Stores the ID of the branch being edited.
  // Null means the user is adding a new branch.
  const [editingId, setEditingId] = useState(null)

  // Stores the branch selected for viewing.
  const [selectedBranch, setSelectedBranch] = useState(null)

  // Displays success and error messages.
  const [message, setMessage] = useState('')

  // Controls loading and saving indicators.
  const [loading, setLoading] = useState(false)

  // Checks the logged-in user's role.
  const userRole = localStorage.getItem('role')

  // Only Administrators can add, edit and delete branches.
  const isAdmin = userRole === 'Administrator'

  // ======================================================
  // LOAD BRANCHES
  // Gets actual branch records from the database.
  // ======================================================

  async function loadBranches() {
    try {
      setLoading(true)

      const data = await getBranches()

      // The controller returns a list of branches.
      setBranches(Array.isArray(data) ? data : [])

      setMessage('')
    } catch (error) {
      setBranches([])
      setMessage(error.message || 'Unable to load branches.')
    } finally {
      setLoading(false)
    }
  }

  // Load branches automatically when the page opens.
  useEffect(() => {
    loadBranches()
  }, [])

  // ======================================================
  // FORM INPUTS
  // Updates the form whenever the user types or checks a box.
  // ======================================================

  function handleChange(event) {
    const { name, value, type, checked } = event.target

    setFormData(previous => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  // ======================================================
  // ADD BRANCH
  // Opens a clean form for creating a new branch.
  // ======================================================

  function handleAdd() {
    if (!isAdmin) {
      setMessage('Only Administrators can add branches.')
      return
    }

    setFormData({ ...emptyForm })
    setEditingId(null)
    setSelectedBranch(null)
    setMessage('')
    setShowForm(true)
  }

  // ======================================================
  // CLOSE FORM
  // Clears the form and closes it.
  // ======================================================

  function closeForm() {
    setShowForm(false)
    setFormData({ ...emptyForm })
    setEditingId(null)
  }

  // ======================================================
  // VALIDATE FORM
  // Checks required fields and duplicate branch numbers.
  // The backend also checks for duplicate numbers.
  // ======================================================

  function validateForm() {
    if (!formData.branchNumber.trim()) {
      return 'Please enter the branch number.'
    }

    if (!formData.branchName.trim()) {
      return 'Please enter the branch name.'
    }

    const duplicate = branches.some(branch =>
      branch.branchNumber?.toLowerCase() ===
        formData.branchNumber.trim().toLowerCase() &&
      branch.branchId !== editingId
    )

    if (duplicate) {
      return 'This branch number already exists.'
    }

    return ''
  }

  // ======================================================
  // SAVE BRANCH
  // Creates a new branch or updates an existing branch.
  // Both operations use the shared API service.
  // ======================================================

  async function handleSubmit(event) {
    event.preventDefault()

    if (!isAdmin) {
      setMessage('Only Administrators can save branch changes.')
      return
    }

    const validationError = validateForm()

    if (validationError) {
      setMessage(validationError)
      return
    }

    // Prepare the information before sending it to the backend.
    const branchData = {
      branchNumber: formData.branchNumber.trim(),
      branchName: formData.branchName.trim(),
      location: formData.location.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      isActive: formData.isActive,
    }

    try {
      setLoading(true)
      setMessage('')

      if (editingId !== null) {
        // Update the selected branch.
        await updateBranch(editingId, branchData)
        setMessage('Branch updated successfully.')
      } else {
        // Create a new branch.
        await createBranch(branchData)
        setMessage('Branch added successfully.')
      }

      // Reload the actual database records.
      const refreshedBranches = await getBranches()

      setBranches(
        Array.isArray(refreshedBranches) ? refreshedBranches : []
      )

      closeForm()
      setSelectedBranch(null)
    } catch (error) {
      setMessage(error.message || 'Unable to save the branch.')
    } finally {
      setLoading(false)
    }
  }

  // ======================================================
  // EDIT BRANCH
  // Opens the form with the selected branch information.
  // ======================================================

  function handleEdit(branch) {
    if (!isAdmin) {
      setMessage('Only Administrators can edit branches.')
      return
    }

    setFormData({
      branchNumber: branch.branchNumber || '',
      branchName: branch.branchName || '',
      location: branch.location || '',
      phone: branch.phone || '',
      email: branch.email || '',
      isActive: branch.isActive ?? true,
    })

    setEditingId(branch.branchId)
    setSelectedBranch(null)
    setMessage('')
    setShowForm(true)
  }

  // ======================================================
  // VIEW BRANCH
  // Displays the complete information of one branch.
  // ======================================================

  function handleView(branch) {
    setSelectedBranch(branch)
    setShowForm(false)
    setMessage('')
  }

  // ======================================================
  // DELETE BRANCH
  // Sends a delete request to the backend.
  // The backend prevents deletion if the branch has
  // employees, adjusters or claims.
  // ======================================================

  async function handleDelete(branch) {
    if (!isAdmin) {
      setMessage('Only Administrators can delete branches.')
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete ${branch.branchName}?`
    )

    if (!confirmed) return

    try {
      setLoading(true)
      setMessage('')

      // Delete the selected branch from the database.
      await deleteBranch(branch.branchId)

      // Remove the branch from the displayed list.
      setBranches(previous =>
        previous.filter(item => item.branchId !== branch.branchId)
      )

      setSelectedBranch(null)
      setMessage('Branch deleted successfully.')
    } catch (error) {
      // Displays the actual reason if deletion is refused.
      setMessage(error.message || 'Unable to delete this branch.')
    } finally {
      setLoading(false)
    }
  }

  // ======================================================
  // SEARCH
  // Searches branch number, name, location, phone and email.
  // ======================================================

  const filteredBranches = branches.filter(branch =>
    [
      branch.branchNumber,
      branch.branchName,
      branch.location,
      branch.phone,
      branch.email,
    ]
      .join(' ')
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  )

  // ======================================================
  // PAGE DISPLAY
  // ======================================================

  return (
    <div className="branches-page">

      {/* Page heading and Add Branch button */}
      <div className="branches-header">
        <div>
          <h1>Branches Management</h1>
          <p>Manage and monitor your insurance company branches.</p>
        </div>

        {isAdmin && (
          <button
            className="add-branch-button"
            onClick={handleAdd}
            disabled={loading}
          >
            + Add Branch
          </button>
        )}
      </div>

      {/* Displays success, validation and backend error messages */}
      {message && (
        <div className="branch-message" role="status">
          {message}
        </div>
      )}

      {/* Shows which data is being displayed */}
      <p className="branch-data-mode">
        Connected to the Branches database.
      </p>

      {/* Add and Edit form */}
      {showForm && (
        <div className="branch-form-container">
          <h2>
            {editingId !== null ? 'Edit Branch' : 'Add New Branch'}
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="branch-form-grid">

              <div className="branch-form-group">
                <label htmlFor="branchNumber">Branch Number *</label>
                <input
                  id="branchNumber"
                  type="text"
                  name="branchNumber"
                  value={formData.branchNumber}
                  onChange={handleChange}
                  placeholder="e.g. BR-004"
                  required
                />
              </div>

              <div className="branch-form-group">
                <label htmlFor="branchName">Branch Name *</label>
                <input
                  id="branchName"
                  type="text"
                  name="branchName"
                  value={formData.branchName}
                  onChange={handleChange}
                  placeholder="Enter branch name"
                  required
                />
              </div>

              <div className="branch-form-group">
                <label htmlFor="location">Location</label>
                <input
                  id="location"
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  placeholder="Enter branch location"
                />
              </div>

              <div className="branch-form-group">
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

              <div className="branch-form-group">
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

              {/* Checkbox for activating or deactivating a branch */}
              <div className="branch-form-group branch-status-group">
                <label htmlFor="isActive">
                  <input
                    id="isActive"
                    type="checkbox"
                    name="isActive"
                    checked={formData.isActive}
                    onChange={handleChange}
                  />
                  Active Branch
                </label>
              </div>
            </div>

            {/* Save and Cancel buttons */}
            <div className="branch-form-buttons">
              <button
                type="submit"
                className="save-branch-button"
                disabled={loading}
              >
                {loading
                  ? 'Saving...'
                  : editingId !== null
                    ? 'Update Branch'
                    : 'Save Branch'}
              </button>

              <button
                type="button"
                className="cancel-branch-button"
                onClick={closeForm}
                disabled={loading}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search field */}
      <div className="branches-search">
        <input
          type="text"
          placeholder="Search by branch number, name, location, phone or email..."
          value={searchTerm}
          onChange={event => setSearchTerm(event.target.value)}
          aria-label="Search branches"
        />
      </div>

      {/* Branch records table */}
      <div className="branches-table-container">
        <table className="branches-table">
          <thead>
            <tr>
              <th>Branch Number</th>
              <th>Branch Name</th>
              <th>Location</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading && branches.length === 0 ? (
              <tr>
                <td colSpan="7" className="branch-empty">
                  Loading branches...
                </td>
              </tr>
            ) : filteredBranches.length > 0 ? (
              filteredBranches.map(branch => (
                <tr key={branch.branchId}>
                  <td>{branch.branchNumber}</td>
                  <td>{branch.branchName}</td>
                  <td>{branch.location || '-'}</td>
                  <td>{branch.phone || '-'}</td>
                  <td>{branch.email || '-'}</td>

                  <td>
                    <span
                      className={
                        branch.isActive
                          ? 'branch-status active'
                          : 'branch-status inactive'
                      }
                    >
                      {branch.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>

                  {/* View is available to all signed-in staff.
                      Edit and Delete are available to Administrators. */}
                  <td className="branch-actions">
                    <button
                      className="view-branch-button"
                      onClick={() => handleView(branch)}
                      disabled={loading}
                    >
                      View
                    </button>

                    {isAdmin && (
                      <>
                        <button
                          className="edit-branch-button"
                          onClick={() => handleEdit(branch)}
                          disabled={loading}
                        >
                          Edit
                        </button>

                        <button
                          className="delete-branch-button"
                          onClick={() => handleDelete(branch)}
                          disabled={loading}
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
                <td colSpan="7" className="branch-empty">
                  {branches.length === 0
                    ? 'No branches have been registered yet.'
                    : 'No branches match your search.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Details panel displayed when View is clicked */}
      {selectedBranch && (
        <div className="branch-details-container">
          <div className="branch-details-header">
            <h2>Branch Details</h2>

            <button
              onClick={() => setSelectedBranch(null)}
              className="close-details-button"
            >
              Close
            </button>
          </div>

          <p>
            <strong>Branch Number:</strong>{' '}
            {selectedBranch.branchNumber}
          </p>

          <p>
            <strong>Branch Name:</strong>{' '}
            {selectedBranch.branchName}
          </p>

          <p>
            <strong>Location:</strong>{' '}
            {selectedBranch.location || '-'}
          </p>

          <p>
            <strong>Phone:</strong>{' '}
            {selectedBranch.phone || '-'}
          </p>

          <p>
            <strong>Email:</strong>{' '}
            {selectedBranch.email || '-'}
          </p>

          <p>
            <strong>Status:</strong>{' '}
            {selectedBranch.isActive ? 'Active' : 'Inactive'}
          </p>
        </div>
      )}

    </div>
  )
}

export default Branches
