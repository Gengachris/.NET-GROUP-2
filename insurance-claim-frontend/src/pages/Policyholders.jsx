
import { useState, useEffect } from 'react'
import './Policyholders.css'

import {
  getPolicyHolders,
  createPolicyHolder,
  updatePolicyHolder,
  deletePolicyHolder
} from '../services/api'

// Empty form used when registering a new policyholder.
const emptyForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  address: '',
  policyNumber: '',
  policyStartDate: '',
  policyEndDate: '',
  coverAmount: '',
  excessAmount: '',
  rowVersion: null
}

// Converts a date received from the API into a date input value.
function formatDate(value) {
  if (!value) return ''

  return String(value).slice(0, 10)
}

// Converts an API record into the format expected by the form.
function preparePolicyholder(person) {
  return {
    ...person,
    policyHolderId: person.policyHolderId,
    policyStartDate: formatDate(person.policyStartDate),
    policyEndDate: formatDate(person.policyEndDate)
  }
}

function Policyholders() {

  // Stores policyholders retrieved from the real database.
  const [policyholders, setPolicyholders] = useState([])

  // Controls the search input.
  const [searchTerm, setSearchTerm] = useState('')

  // Controls whether the registration form is visible.
  const [showForm, setShowForm] = useState(false)

  // Stores information entered into the form.
  const [formData, setFormData] = useState(emptyForm)

  // Stores the ID of the record being edited.
  const [editingId, setEditingId] = useState(null)

  // Stores the selected record when View is clicked.
  const [selectedPolicyholder, setSelectedPolicyholder] = useState(null)

  // Stores success and error messages.
  const [message, setMessage] = useState('')

  // Controls loading and saving indicators.
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Loads policyholders from the database through the API.
  async function loadPolicyholders() {
    setLoading(true)

    try {
      const result = await getPolicyHolders()

      const records = Array.isArray(result)
        ? result
        : result?.$values || []

      setPolicyholders(records.map(preparePolicyholder))
      setMessage('')
    } catch (error) {
      setMessage(error.message || 'Could not load policyholders.')
    } finally {
      setLoading(false)
    }
  }

  // Load the records automatically when this page opens.
  useEffect(() => {
    loadPolicyholders()
  }, [])

  // Updates one form field without changing other fields.
  function handleChange(event) {
    const { name, value } = event.target

    setFormData(previousData => ({
      ...previousData,
      [name]: value
    }))
  }

  // Clears the form and closes it.
  function closeForm() {
    setFormData(emptyForm)
    setEditingId(null)
    setShowForm(false)
    setMessage('')
  }

  // Checks the information before sending it to the API.
  function validateForm() {
    const startDate = new Date(formData.policyStartDate)
    const endDate = new Date(formData.policyEndDate)

    const cover = Number(formData.coverAmount)
    const excess = Number(formData.excessAmount)

    if (
      !formData.firstName.trim() ||
      !formData.lastName.trim() ||
      !formData.policyNumber.trim()
    ) {
      return 'First name, last name and policy number are required.'
    }

    if (!formData.policyStartDate || !formData.policyEndDate) {
      return 'Please enter both policy dates.'
    }

    if (endDate <= startDate) {
      return 'The policy end date must be after the start date.'
    }

    if (!Number.isFinite(cover) || cover <= 0) {
      return 'Cover amount must be greater than zero.'
    }

    if (
      !Number.isFinite(excess) ||
      excess <= 0 ||
      excess >= cover
    ) {
      return 'Excess amount must be greater than zero and less than the cover amount.'
    }

    // Check duplicate policy numbers among the loaded records.
    const duplicatePolicy = policyholders.some(person =>
      person.policyNumber?.toLowerCase() ===
        formData.policyNumber.trim().toLowerCase() &&
      person.policyHolderId !== editingId
    )

    if (duplicatePolicy) {
      return 'This policy number is already registered.'
    }

    return ''
  }

  // Saves a new policyholder or updates an existing database record.
  async function handleSubmit(event) {
    event.preventDefault()

    if (saving) return

    const validationError = validateForm()

    if (validationError) {
      setMessage(validationError)
      return
    }

    // Prepare the exact information expected by the backend.
    const savedData = {
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      email: formData.email.trim() || null,
      phone: formData.phone.trim() || null,
      address: formData.address.trim() || null,
      policyNumber: formData.policyNumber.trim(),
      policyStartDate: formData.policyStartDate,
      policyEndDate: formData.policyEndDate,
      coverAmount: Number(formData.coverAmount),
      excessAmount: Number(formData.excessAmount)
    }

    // Preserve the original rowVersion when updating.
    if (editingId !== null) {
      savedData.rowVersion = formData.rowVersion
    }

    setSaving(true)
    setMessage('')

    try {
      if (editingId !== null) {
        await updatePolicyHolder(editingId, savedData)
        setMessage('Policyholder updated successfully.')
      } else {
        await createPolicyHolder(savedData)
        setMessage('Policyholder registered successfully.')
      }

      // Reload the database records after saving.
      await loadPolicyholders()

      setFormData(emptyForm)
      setEditingId(null)
      setShowForm(false)
    } catch (error) {
      setMessage(error.message || 'Could not save the policyholder.')
    } finally {
      setSaving(false)
    }
  }

  // Opens the form with the selected database record.
  function handleEdit(person) {
    setFormData({
      firstName: person.firstName || '',
      lastName: person.lastName || '',
      email: person.email || '',
      phone: person.phone || '',
      address: person.address || '',
      policyNumber: person.policyNumber || '',
      policyStartDate: formatDate(person.policyStartDate),
      policyEndDate: formatDate(person.policyEndDate),
      coverAmount: String(person.coverAmount ?? ''),
      excessAmount: String(person.excessAmount ?? ''),
      rowVersion: person.rowVersion || null
    })

    setEditingId(person.policyHolderId)
    setShowForm(true)
    setSelectedPolicyholder(null)
    setMessage('')
  }

  // Deletes a policyholder from the actual database.
  async function handleDelete(person) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${person.firstName} ${person.lastName}?`
    )

    if (!confirmed) return

    setMessage('')

    try {
      await deletePolicyHolder(person.policyHolderId)

      setMessage('Policyholder deleted successfully.')

      // Refresh the list after deletion.
      await loadPolicyholders()

      if (
        selectedPolicyholder?.policyHolderId === person.policyHolderId
      ) {
        setSelectedPolicyholder(null)
      }
    } catch (error) {
      setMessage(error.message || 'Could not delete the policyholder.')
    }
  }

  // Searches the records already loaded from the database.
  const filteredPolicyholders = policyholders.filter(person => {
    const search = searchTerm.toLowerCase()

    return (
      `${person.firstName || ''} ${person.lastName || ''}`
        .toLowerCase()
        .includes(search) ||
      (person.phone || '').toLowerCase().includes(search) ||
      (person.email || '').toLowerCase().includes(search) ||
      (person.address || '').toLowerCase().includes(search) ||
      (person.policyNumber || '').toLowerCase().includes(search)
    )
  })

  return (
    <div className="policyholders-page">

      {/* Page heading and Add button */}
      <div className="policyholders-header">
        <div>
          <h1>Policyholders</h1>
          <p>Manage and view registered policyholders.</p>
        </div>

        <button
          className="add-policyholder-button"
          onClick={() => {
            setFormData(emptyForm)
            setEditingId(null)
            setMessage('')
            setShowForm(true)
          }}
          disabled={saving}
        >
          + Add Policyholder
        </button>
      </div>

      {/* Search field */}
      <div className="policyholders-search">
        <input
          type="text"
          placeholder="Search by name, phone, email or policy number..."
          value={searchTerm}
          onChange={event => setSearchTerm(event.target.value)}
        />
      </div>

      {/* Feedback message */}
      {message && (
        <p className="policyholder-message" role="status">
          {message}
        </p>
      )}

      {/* Registration and editing form */}
      {showForm && (
        <div className="policyholder-form-container">

          <h2>
            {editingId !== null
              ? 'Edit Policyholder'
              : 'Register New Policyholder'}
          </h2>

          <p>Enter the policyholder's information below.</p>

          <form onSubmit={handleSubmit}>

            <div className="policyholder-form-group">
              <label>First Name *</label>
              <input
                type="text"
                name="firstName"
                placeholder="Enter first name"
                value={formData.firstName}
                onChange={handleChange}
                required
              />
            </div>

            <div className="policyholder-form-group">
              <label>Last Name *</label>
              <input
                type="text"
                name="lastName"
                placeholder="Enter last name"
                value={formData.lastName}
                onChange={handleChange}
                required
              />
            </div>

            <div className="policyholder-form-group">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                placeholder="Enter email address"
                value={formData.email}
                onChange={handleChange}
              />
            </div>

            <div className="policyholder-form-group">
              <label>Phone Number</label>
              <input
                type="tel"
                name="phone"
                placeholder="Enter phone number"
                value={formData.phone}
                onChange={handleChange}
              />
            </div>

            <div className="policyholder-form-group">
              <label>Address</label>
              <input
                type="text"
                name="address"
                placeholder="Enter address"
                value={formData.address}
                onChange={handleChange}
              />
            </div>

            <div className="policyholder-form-group">
              <label>Policy Number *</label>
              <input
                type="text"
                name="policyNumber"
                placeholder="Example: POL-1004"
                value={formData.policyNumber}
                onChange={handleChange}
                required
              />
            </div>

            <div className="policyholder-form-group">
              <label>Policy Start Date *</label>
              <input
                type="date"
                name="policyStartDate"
                value={formData.policyStartDate}
                onChange={handleChange}
                required
              />
            </div>

            <div className="policyholder-form-group">
              <label>Policy End Date *</label>
              <input
                type="date"
                name="policyEndDate"
                value={formData.policyEndDate}
                onChange={handleChange}
                min={formData.policyStartDate || undefined}
                required
              />
            </div>

            <div className="policyholder-form-group">
              <label>Cover Amount *</label>
              <input
                type="number"
                name="coverAmount"
                placeholder="Enter cover amount"
                min="0.01"
                step="0.01"
                value={formData.coverAmount}
                onChange={handleChange}
                required
              />
            </div>

            <div className="policyholder-form-group">
              <label>Excess Amount *</label>
              <input
                type="number"
                name="excessAmount"
                placeholder="Enter excess amount"
                min="0.01"
                step="0.01"
                value={formData.excessAmount}
                onChange={handleChange}
                required
              />
            </div>

            <div className="policyholder-form-buttons">
              <button
                type="submit"
                className="save-policyholder-button"
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : editingId !== null
                    ? 'Update Policyholder'
                    : 'Save Policyholder'}
              </button>

              <button
                type="button"
                className="cancel-policyholder-button"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>
            </div>

          </form>
        </div>
      )}

      {/* Policyholders table */}
      <div className="policyholders-table-container">

        <table className="policyholders-table">

          <thead>
            <tr>
              <th>Full Name</th>
              <th>Policy Number</th>
              <th>Phone Number</th>
              <th>Email</th>
              <th>Address</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6">Loading policyholders...</td>
              </tr>
            ) : filteredPolicyholders.length > 0 ? (
              filteredPolicyholders.map(person => (
                <tr key={person.policyHolderId}>
                  <td>{person.firstName} {person.lastName}</td>
                  <td>{person.policyNumber}</td>
                  <td>{person.phone || '—'}</td>
                  <td>{person.email || '—'}</td>
                  <td>{person.address || '—'}</td>

                  <td>
                    <button
                      type="button"
                      className="view-button"
                      onClick={() => setSelectedPolicyholder(person)}
                    >
                      View
                    </button>

                    <button
                      type="button"
                      className="edit-button"
                      onClick={() => handleEdit(person)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => handleDelete(person)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="6">
                  No policyholders found.
                </td>
              </tr>
            )}
          </tbody>

        </table>
      </div>

      {/* View details of a selected policyholder */}
      {selectedPolicyholder && (
        <div className="policyholder-form-container">

          <h2>Policyholder Details</h2>

          <p>
            <strong>Name:</strong>{' '}
            {selectedPolicyholder.firstName} {selectedPolicyholder.lastName}
          </p>

          <p>
            <strong>Policy Number:</strong>{' '}
            {selectedPolicyholder.policyNumber}
          </p>

          <p>
            <strong>Email:</strong>{' '}
            {selectedPolicyholder.email || 'Not provided'}
          </p>

          <p>
            <strong>Phone:</strong>{' '}
            {selectedPolicyholder.phone || 'Not provided'}
          </p>

          <p>
            <strong>Address:</strong>{' '}
            {selectedPolicyholder.address || 'Not provided'}
          </p>

          <p>
            <strong>Policy Start:</strong>{' '}
            {formatDate(selectedPolicyholder.policyStartDate)}
          </p>

          <p>
            <strong>Policy End:</strong>{' '}
            {formatDate(selectedPolicyholder.policyEndDate)}
          </p>

          <p>
            <strong>Cover Amount:</strong>{' '}
            {selectedPolicyholder.coverAmount}
          </p>

          <p>
            <strong>Excess Amount:</strong>{' '}
            {selectedPolicyholder.excessAmount}
          </p>

          <button
            type="button"
            className="cancel-policyholder-button"
            onClick={() => setSelectedPolicyholder(null)}
          >
            Close Details
          </button>

        </div>
      )}

    </div>
  )
}

export default Policyholders
