
import { useState } from 'react'
import './PublicStatus.css'

// These are demonstration details from the project guide.
// Replace this sample with the real API response when the endpoint is ready.
const demoClaim = {
  policyNumber: 'POL-1001',
  claimNumber: 'CLM-2026-0142',
  lastFourDigits: '4417',
  status: 'Under Review',
}

// Convert some internal status names into the public wording required
// by the project guide. Other statuses keep their original wording.
const publicStatusNames = {
  Submitted: 'Reported',
  'Pending Documents': 'Waiting for documents',
  Rejected: 'Declined',
}

function PublicStatus() {
  // Store what the visitor types into the three input fields.
  const [formData, setFormData] = useState({
    policyNumber: '',
    claimNumber: '',
    lastFourDigits: '',
  })

  // Store the status result or an error message.
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)

  // Update the correct field whenever the visitor types.
  function handleChange(event) {
    const { name, value } = event.target

    // Phone verification must contain numbers only and no more than 4 digits.
    const cleanedValue =
      name === 'lastFourDigits'
        ? value.replace(/\D/g, '').slice(0, 4)
        : value

    setFormData((previousData) => ({
      ...previousData,
      [name]: cleanedValue,
    }))

    // Clear old messages when the visitor changes the information.
    setError('')
    setResult('')
    setSearched(false)
  }

  // Check the entered information against the demonstration record.
  function handleSubmit(event) {
    event.preventDefault()

    const policyNumber = formData.policyNumber.trim().toUpperCase()
    const claimNumber = formData.claimNumber.trim().toUpperCase()
    const lastFourDigits = formData.lastFourDigits.trim()

    // All three fields are required.
    if (!policyNumber || !claimNumber || !lastFourDigits) {
      setError('Please complete all three fields.')
      setResult('')
      setSearched(false)
      return
    }

    // The final phone field must contain exactly four digits.
    if (!/^\d{4}$/.test(lastFourDigits)) {
      setError('Please enter exactly four phone digits.')
      setResult('')
      setSearched(false)
      return
    }

    setSearched(true)

    // Match all three values. Do not reveal any other customer information.
    const isMatch =
      policyNumber === demoClaim.policyNumber &&
      claimNumber === demoClaim.claimNumber &&
      lastFourDigits === demoClaim.lastFourDigits

    if (!isMatch) {
      setError('No matching claim was found. Please check your information.')
      setResult('')
      return
    }

    // Display the approved public wording for the claim status.
    const displayedStatus =
      publicStatusNames[demoClaim.status] || demoClaim.status

    setResult(displayedStatus)
    setError('')
  }

  // Clear the form and remove any previous search result.
  function handleReset() {
    setFormData({
      policyNumber: '',
      claimNumber: '',
      lastFourDigits: '',
    })

    setResult('')
    setError('')
    setSearched(false)
  }

  return (
    <main className="public-status-page">
      {/* Main content container */}
      <section className="public-status-card">

        {/* Page heading and short explanation */}
        <div className="public-status-header">
          <div className="public-status-icon">✓</div>
          <h1>Check Claim Status</h1>
          <p>
            Enter your policy and claim details below to check the current
            status of your claim.
          </p>
        </div>

        {/* Search form */}
        <form className="public-status-form" onSubmit={handleSubmit}>

          {/* Policy number field */}
          <div className="public-status-field">
            <label htmlFor="policyNumber">Policy Number</label>
            <input
              id="policyNumber"
              name="policyNumber"
              type="text"
              placeholder="Example: POL-1001"
              value={formData.policyNumber}
              onChange={handleChange}
              autoComplete="off"
            />
          </div>

          {/* Claim number field */}
          <div className="public-status-field">
            <label htmlFor="claimNumber">Claim Number</label>
            <input
              id="claimNumber"
              name="claimNumber"
              type="text"
              placeholder="Example: CLM-2026-0142"
              value={formData.claimNumber}
              onChange={handleChange}
              autoComplete="off"
            />
          </div>

          {/* Last four phone digits field */}
          <div className="public-status-field">
            <label htmlFor="lastFourDigits">Last 4 Phone Digits</label>
            <input
              id="lastFourDigits"
              name="lastFourDigits"
              type="text"
              inputMode="numeric"
              placeholder="Enter 4 digits"
              value={formData.lastFourDigits}
              onChange={handleChange}
              maxLength={4}
              autoComplete="off"
            />
            <small>
              Enter the last four digits of the phone number registered
              with your policy.
            </small>
          </div>

          {/* Display validation or search errors */}
          {error && (
            <div className="public-status-error" role="alert">
              {error}
            </div>
          )}

          {/* Form action buttons */}
          <div className="public-status-actions">
            <button type="submit" className="public-status-search-button">
              Check Status
            </button>

            <button
              type="button"
              className="public-status-reset-button"
              onClick={handleReset}
            >
              Clear
            </button>
          </div>
        </form>

        {/* Show only the claim status when a matching record is found */}
        {result && (
          <div className="public-status-result" role="status">
            <span className="public-status-result-label">
              Current Claim Status
            </span>
            <h2>{result}</h2>
            <p>
              This is the current status recorded for your claim.
            </p>
          </div>
        )}

        {/* A small privacy message at the bottom of the page */}
        <div className="public-status-privacy">
          <span>🔒</span>
          <p>
            For your privacy, this page displays the claim status only.
          </p>
        </div>
      </section>
    </main>
  )
}

export default PublicStatus
