
import { useState } from 'react'
import { lookupPublicClaim } from '../service/api'
import './PublicStatus.css'

const publicStatusNames = {
  Submitted: 'Reported',
  'Pending Documents': 'Waiting for documents',
  Rejected: 'Declined',
}

function PublicStatus() {
  const [formData, setFormData] = useState({
    policyNumber: '',
    claimNumber: '',
    phoneLast4: '',
  })

  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target

    const cleanedValue =
      name === 'phoneLast4'
        ? value.replace(/\D/g, '').slice(0, 4)
        : value

    setFormData((previous) => ({
      ...previous,
      [name]: cleanedValue,
    }))

    setError('')
    setResult('')
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const details = {
      policyNumber: formData.policyNumber.trim().toUpperCase(),
      claimNumber: formData.claimNumber.trim().toUpperCase(),
      phoneLast4: formData.phoneLast4.trim(),
    }

    if (!details.policyNumber || !details.claimNumber || !details.phoneLast4) {
      setError('Please complete all three fields.')
      return
    }

    if (!/^\d{4}$/.test(details.phoneLast4)) {
      setError('Please enter exactly four phone digits.')
      return
    }

    setLoading(true)
    setError('')
    setResult('')

    try {
      const data = await lookupPublicClaim(details)

      const status = data.status ?? data.claimStatus

      if (!status) {
        throw new Error('The claim status was not returned by the server.')
      }

      setResult(publicStatusNames[status] || status)
    } catch (err) {
      setError(err.message || 'Unable to check claim status. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  function handleReset() {
    setFormData({
      policyNumber: '',
      claimNumber: '',
      phoneLast4: '',
    })
    setResult('')
    setError('')
  }

  return (
    <main className="public-status-page">
      <section className="public-status-card">
        <div className="public-status-header">
          <div className="public-status-icon">✓</div>
          <h1>Check Claim Status</h1>
          <p>
            Enter your policy and claim details below to check the current
            status of your claim.
          </p>
        </div>

        <form className="public-status-form" onSubmit={handleSubmit}>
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
              required
            />
          </div>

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
              required
            />
          </div>

          <div className="public-status-field">
            <label htmlFor="phoneLast4">Last 4 Phone Digits</label>
            <input
              id="phoneLast4"
              name="phoneLast4"
              type="text"
              inputMode="numeric"
              placeholder="Enter 4 digits"
              value={formData.phoneLast4}
              onChange={handleChange}
              maxLength={4}
              autoComplete="off"
              required
            />
            <small>
              Enter the last four digits of the phone number registered
              with your policy.
            </small>
          </div>

          {error && (
            <div className="public-status-error" role="alert">
              {error}
            </div>
          )}

          <div className="public-status-actions">
            <button
              type="submit"
              className="public-status-search-button"
              disabled={loading}
            >
              {loading ? 'Checking...' : 'Check Status'}
            </button>

            <button
              type="button"
              className="public-status-reset-button"
              onClick={handleReset}
              disabled={loading}
            >
              Clear
            </button>
          </div>
        </form>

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
