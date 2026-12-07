import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getBranches, getClaims } from '../service/api.js'
import { statusLabel } from '../utils/status.js'

const CLAIM_STATUSES = [
  'Submitted',
  'Under Review',
  'Pending Documents',
  'Under Investigation',
  'Pending Approval',
  'Approved',
  'Partially Paid',
  'Paid',
  'Rejected',
]

const EMPTY_FILTERS = {
  status: '',
  claimNumber: '',
  branchId: '',
}

let storedClaimFilters = { ...EMPTY_FILTERS }
let storedClaims = null

function sameFilters(left, right) {
  return left.status === right.status
    && left.claimNumber === right.claimNumber
    && left.branchId === right.branchId
}

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}

function formatAmount(value) {
  return new Intl.NumberFormat('en-RW', {
    style: 'currency',
    currency: 'RWF',
    maximumFractionDigits: 2,
  }).format(Number(value))
}

export default function ClaimsPage() {
  const [claims, setClaims] = useState(() => storedClaims ?? [])
  const [branches, setBranches] = useState([])
  const [draftFilters, setDraftFilters] = useState(storedClaimFilters)
  const [filters, setFilters] = useState(storedClaimFilters)
  const [loadingClaims, setLoadingClaims] = useState(storedClaims === null)
  const [claimsError, setClaimsError] = useState(null)
  const [branchesError, setBranchesError] = useState(null)
  const isAdjuster = localStorage.getItem('role') === 'Claims Adjuster'

  useEffect(() => {
    let active = true

    getBranches()
      .then((rows) => {
        if (!Array.isArray(rows)) {
          throw new Error('The branches response was invalid.')
        }
        if (active) setBranches(rows)
      })
      .catch((error) => {
        if (active) setBranchesError(error)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      const alreadyShown = storedClaims !== null && sameFilters(storedClaimFilters, filters)
      if (!alreadyShown) setLoadingClaims(true)
      setClaimsError(null)

      try {
        const rows = await getClaims(filters)
        if (!Array.isArray(rows)) {
          throw new Error('The claims response was invalid.')
        }
        if (active) {
          storedClaims = rows
          storedClaimFilters = filters
          setClaims(rows)
        }
      } catch (error) {
        if (active) setClaimsError(error)
      } finally {
        if (active) setLoadingClaims(false)
      }
    }, 0)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [filters])

  function applyFilters(event) {
    event.preventDefault()
    setFilters({
      status: draftFilters.status,
      claimNumber: draftFilters.claimNumber.trim(),
      branchId: draftFilters.branchId,
    })
  }

  function clearFilters() {
    setDraftFilters({ ...EMPTY_FILTERS })
    setFilters({ ...EMPTY_FILTERS })
  }

  return (
    <section className="min-h-screen bg-slate-50 p-6 text-slate-800 lg:p-11">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Claim file</p>
        <h1 className="mt-1 text-2xl font-bold">Claims</h1>
        <p className="mt-2 text-sm text-slate-500">
          {isAdjuster
            ? 'Claims assigned to you. Select a claim to review its details.'
            : 'Browse claims and select one to review its details.'}
        </p>
      </div>

      <form
        className="mb-5 grid gap-4 rounded-lg border border-slate-200 bg-white p-5 md:grid-cols-2 xl:grid-cols-4"
        onSubmit={applyFilters}
      >
        <label className="block text-sm font-semibold">
          Status
          <select
            className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-normal"
            onChange={(event) => setDraftFilters((current) => ({ ...current, status: event.target.value }))}
            value={draftFilters.status}
          >
            <option value="">All statuses</option>
            {CLAIM_STATUSES.map((status) => (
              <option key={status} value={status}>{statusLabel(status)}</option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-semibold">
          Claim number
          <input
            className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
            onChange={(event) => setDraftFilters((current) => ({ ...current, claimNumber: event.target.value }))}
            placeholder="Search claim number"
            value={draftFilters.claimNumber}
          />
        </label>

        <label className="block text-sm font-semibold">
          Branch
          <select
            className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-normal disabled:bg-slate-100"
            disabled={Boolean(branchesError) || branches.length === 0}
            onChange={(event) => setDraftFilters((current) => ({ ...current, branchId: event.target.value }))}
            value={draftFilters.branchId}
          >
            <option value="">All branches</option>
            {branches.map((branch) => (
              <option key={branch.branchId} value={branch.branchId}>
                {branch.branchName}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-end gap-2">
          <button
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            type="submit"
          >
            Apply filters
          </button>
          <button
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            onClick={clearFilters}
            type="button"
          >
            Clear
          </button>
        </div>
      </form>

      {branchesError && (
        <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          Branch options could not be loaded: {branchesError.message}
        </p>
      )}
      {claimsError && (
        <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          Claims could not be loaded: {claimsError.message}
        </p>
      )}

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold">Claims list</h2>
          {!loadingClaims && !claimsError && (
            <span className="text-sm text-slate-500">{claims.length} claims</span>
          )}
        </div>

        {loadingClaims ? (
          <p className="p-6 text-sm text-slate-500">Loading claims…</p>
        ) : !claimsError && claims.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No claims match the selected filters.</p>
        ) : !claimsError ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Claim number</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Incident date</th>
                  <th className="px-5 py-3 font-semibold">Claim amount</th>
                  <th className="px-5 py-3 font-semibold">Branch</th>
                  <th className="px-5 py-3 font-semibold"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {claims.map((claim) => {
                  const branch = branches.find(
                    (item) => Number(item.branchId) === Number(claim.branchId)
                  )

                  return (
                    <tr className="border-t border-slate-200 text-slate-700 hover:bg-slate-50" key={claim.claimId}>
                      <td className="px-5 py-4 font-semibold text-blue-700">{claim.claimNumber}</td>
                      <td className="px-5 py-4">{statusLabel(claim.status)}</td>
                      <td className="px-5 py-4">{formatDate(claim.incidentDate)}</td>
                      <td className="px-5 py-4">{formatAmount(claim.claimAmount)}</td>
                      <td className="px-5 py-4">{branch?.branchName || `Branch ${claim.branchId}`}</td>
                      <td className="px-5 py-4">
                        <Link
                          className="font-semibold text-blue-700 hover:underline"
                          to={`/claims/${claim.claimId}`}
                        >
                          Open claim
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </section>
  )
}
