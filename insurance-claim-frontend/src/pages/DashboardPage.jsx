import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LoadingPanel } from '../components/LoadingError.jsx'
import {
  downloadDashboardCsv,
  getBranches,
  getDashboardSummary,
} from '../service/api.js'
import { formatMoney, statusLabel } from '../utils/status.js'

function MetricCard({ label, value, detail }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{detail}</p>
    </article>
  )
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(null)
  const [branches, setBranches] = useState([])
  const [filters, setFilters] = useState({ status: '', branchId: '', late: false })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [branchError, setBranchError] = useState(null)
  const [exportError, setExportError] = useState(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      try {
        const result = await getBranches()
        if (active) setBranches(result.filter((branch) => branch.isActive))
      } catch (requestError) {
        if (active) setBranchError(requestError)
      }
    }, 0)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError(null)
      try {
        const result = await getDashboardSummary(filters)
        if (active) setSummary(result)
      } catch (requestError) {
        if (active) setError(requestError)
      } finally {
        if (active) setLoading(false)
      }
    }, 0)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [filters])

  async function exportClaims() {
    setExporting(true)
    setExportError(null)
    try {
      const csv = await downloadDashboardCsv(filters)
      const url = URL.createObjectURL(csv)
      const link = document.createElement('a')
      link.href = url
      link.download = 'claims.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (requestError) {
      setExportError(requestError)
    } finally {
      setExporting(false)
    }
  }

  const statuses = summary?.byStatus || []
  const largestStatusCount = Math.max(1, ...statuses.map((row) => row.count))
  const statusOptions = statuses.map((row) => row.status)
  if (filters.status && !statusOptions.includes(filters.status)) {
    statusOptions.unshift(filters.status)
  }

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Operations</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Claims dashboard</h1>
          <p className="mt-2 text-sm text-slate-500">
            Live claims and workload summary for your authorized scope.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            disabled={exporting}
            onClick={exportClaims}
            type="button"
          >
            {exporting ? 'Preparing export…' : 'Export claims'}
          </button>
          {['Administrator', 'Claims Manager'].includes(localStorage.getItem('role')) && (
            <Link
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              to="/claims/new"
            >
              Submit a claim
            </Link>
          )}
        </div>
      </div>

      {branchError && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" role="alert">
          Branch filters could not be loaded: {branchError.message}
        </p>
      )}
      {exportError && (
        <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">
          Export failed: {exportError.message}
        </p>
      )}

      <div className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <label className="grid gap-1 text-xs font-semibold text-slate-600">
          Branch
          <select
            className="min-w-52 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800"
            onChange={(event) => setFilters((current) => ({ ...current, branchId: event.target.value }))}
            value={filters.branchId}
          >
            <option value="">All branches</option>
            {branches.map((branch) => (
              <option key={branch.branchId} value={branch.branchId}>
                {branch.branchName}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1 text-xs font-semibold text-slate-600">
          Claim status
          <select
            className="min-w-52 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800"
            onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
            value={filters.status}
          >
            <option value="">All statuses</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>{statusLabel(status)}</option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 rounded-md px-2 py-2 text-sm text-slate-700">
          <input
            checked={filters.late}
            className="size-4 rounded border-slate-300 text-blue-600"
            onChange={(event) => setFilters((current) => ({ ...current, late: event.target.checked }))}
            type="checkbox"
          />
          Late claims only
        </label>

        {(filters.status || filters.branchId || filters.late) && (
          <button
            className="px-2 py-2 text-sm font-semibold text-blue-700 hover:underline"
            onClick={() => setFilters({ status: '', branchId: '', late: false })}
            type="button"
          >
            Clear filters
          </button>
        )}
      </div>

      <LoadingPanel loading={loading} error={error}>
        {summary && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                detail="Claims visible to your role"
                label="Total claims"
                value={summary.total}
              />
              <MetricCard
                detail="In an active workflow status"
                label="Open claims"
                value={summary.open}
              />
              <MetricCard
                detail={`No update for ${summary.lateAfterDays} days or more`}
                label="Late claims"
                value={summary.late.total}
              />
              <MetricCard
                detail="Late files awaiting customer documents"
                label="Waiting on customer"
                value={summary.late.waitingOnCustomer}
              />
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]">
              <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-slate-900">Claims by status</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Counts reflect the current filters and your role’s claim access.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-400">{summary.total} total</span>
                </div>
                {statuses.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                    No claims match these filters.
                  </p>
                ) : (
                  <div className="grid gap-4">
                    {statuses.map((row) => (
                      <div key={row.status}>
                        <div className="mb-1.5 flex justify-between gap-3 text-sm">
                          <span className="font-medium text-slate-700">{statusLabel(row.status)}</span>
                          <span className="tabular-nums text-slate-500">{row.count}</span>
                        </div>
                        <div
                          aria-label={`${row.count} claims with status ${statusLabel(row.status)}`}
                          className="h-2.5 overflow-hidden rounded-full bg-slate-100"
                          role="img"
                        >
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${(row.count / largestStatusCount) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>

              <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="font-bold text-slate-900">Late claim follow-up</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Open claims without an update for {summary.lateAfterDays} days or more.
                </p>
                <div className="mt-5 grid gap-3">
                  <div className="flex items-center justify-between rounded-lg bg-amber-50 px-4 py-3">
                    <span className="text-sm font-medium text-amber-900">Waiting on customer</span>
                    <strong className="text-lg text-amber-900">{summary.late.waitingOnCustomer}</strong>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-blue-50 px-4 py-3">
                    <span className="text-sm font-medium text-blue-900">Waiting on office</span>
                    <strong className="text-lg text-blue-900">{summary.late.waitingOnOffice}</strong>
                  </div>
                </div>
              </article>
            </div>

            <article className="mt-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="font-bold text-slate-900">Payment summary</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Totals for claims included by the current filters.
                </p>
              </div>
              {summary.payments ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-emerald-50 p-4">
                    <p className="text-sm font-medium text-emerald-800">Confirmed payments</p>
                    <p className="mt-2 text-2xl font-bold text-emerald-950">
                      {formatMoney(summary.payments.confirmedTotal)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-4">
                    <p className="text-sm font-medium text-amber-800">Pending payments</p>
                    <p className="mt-2 text-2xl font-bold text-amber-950">
                      {formatMoney(summary.payments.pendingTotal)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                  Payment totals are not available for your current role.
                </p>
              )}
            </article>
          </>
        )}
      </LoadingPanel>
    </section>
  )
}
