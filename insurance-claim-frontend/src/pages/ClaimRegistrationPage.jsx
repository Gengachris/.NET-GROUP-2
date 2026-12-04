import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LoadingPanel } from '../components/LoadingError.jsx'
import { getBranches, getPolicyHolders, registerClaim } from '../service/api.js'

function todayLocal() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const fieldClass = 'mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm'

export default function ClaimRegistrationPage() {
  const [policyHolders, setPolicyHolders] = useState([])
  const [branches, setBranches] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [submitError, setSubmitError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const [form, setForm] = useState({
    policyHolderId: '',
    branchId: '',
    incidentDate: todayLocal(),
    claimAmount: '',
    incidentDescription: '',
    incidentLocation: '',
  })

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const [holderRows, branchRows] = await Promise.all([
          getPolicyHolders(),
          getBranches(),
        ])
        if (active) {
          setPolicyHolders(holderRows)
          setBranches(branchRows.filter((branch) => branch.isActive))
        }
      } catch (requestError) {
        if (active) setLoadError(requestError)
      } finally {
        if (active) setLoading(false)
      }
    }, 0)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setSubmitError(null)
    setResult(null)
    try {
      const response = await registerClaim({
        ...form,
        policyHolderId: Number(form.policyHolderId),
        branchId: Number(form.branchId),
        claimAmount: Number(form.claimAmount),
      })
      setResult(response)
    } catch (requestError) {
      setSubmitError(requestError)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section>
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Claims</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Submit a claim</h1>
        <p className="mt-2 text-sm text-slate-500">
          Record the incident details. The policy and branch must be active for the incident date.
        </p>
      </div>

      {result && (
        <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">
          <p className="font-semibold">
            Claim {result.claimNumber} was submitted with status {result.status}.
          </p>
          {result.warning && <p className="mt-1">{result.warning}</p>}
          <Link className="mt-2 inline-block font-semibold underline" to={`/claims/${result.claimId}`}>
            View claim
          </Link>
        </div>
      )}

      {submitError && (
        <p className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {submitError.message}
        </p>
      )}

      <LoadingPanel loading={loading} error={loadError}>
        {policyHolders.length === 0 || branches.length === 0 ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            A claim cannot be submitted until there is at least one policyholder and one active branch.
          </p>
        ) : (
          <form
            className="grid gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2"
            onSubmit={submit}
          >
            <label className="text-sm font-semibold text-slate-700">
              Policyholder
              <select
                className={fieldClass}
                name="policyHolderId"
                onChange={updateField}
                required
                value={form.policyHolderId}
              >
                <option value="">Select a policyholder</option>
                {policyHolders.map((holder) => (
                  <option key={holder.policyHolderId} value={holder.policyHolderId}>
                    {holder.policyNumber} — {holder.firstName} {holder.lastName}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-semibold text-slate-700">
              Registering branch
              <select
                className={fieldClass}
                name="branchId"
                onChange={updateField}
                required
                value={form.branchId}
              >
                <option value="">Select an active branch</option>
                {branches.map((branch) => (
                  <option key={branch.branchId} value={branch.branchId}>
                    {branch.branchName}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-semibold text-slate-700">
              Incident date
              <input
                className={fieldClass}
                max={todayLocal()}
                name="incidentDate"
                onChange={updateField}
                required
                type="date"
                value={form.incidentDate}
              />
            </label>

            <label className="text-sm font-semibold text-slate-700">
              Claim amount (RWF)
              <input
                className={fieldClass}
                min="0.01"
                name="claimAmount"
                onChange={updateField}
                required
                step="0.01"
                type="number"
                value={form.claimAmount}
              />
            </label>

            <label className="text-sm font-semibold text-slate-700 md:col-span-2">
              Incident location
              <input
                className={fieldClass}
                maxLength="200"
                name="incidentLocation"
                onChange={updateField}
                required
                value={form.incidentLocation}
              />
            </label>

            <label className="text-sm font-semibold text-slate-700 md:col-span-2">
              Incident description
              <textarea
                className={fieldClass}
                name="incidentDescription"
                onChange={updateField}
                required
                rows="4"
                value={form.incidentDescription}
              />
            </label>

            <div className="flex flex-wrap gap-3 md:col-span-2">
              <button
                className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                disabled={submitting}
                type="submit"
              >
                {submitting ? 'Submitting…' : 'Submit claim'}
              </button>
              <Link
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                to="/"
              >
                Cancel
              </Link>
            </div>
          </form>
        )}
      </LoadingPanel>
    </section>
  )
}
