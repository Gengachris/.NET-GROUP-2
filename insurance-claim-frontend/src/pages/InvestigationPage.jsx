import { useEffect, useState } from 'react'
import { getBranches, getClaim, getInvestigations, saveInvestigation, submitInvestigation } from '../service/api'
import ConflictNotice from '../components/ConflictNotice'
import { formatMoney, statusLabel } from '../utils/status.js'

export default function InvestigationPage() {
  const [rows, setRows] = useState([])
  const [branches, setBranches] = useState([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [listVersion, setListVersion] = useState(0)
  const [claimId, setClaimId] = useState('')
  const [claim, setClaim] = useState(null)
  const [claimLoading, setClaimLoading] = useState(false)
  const [claimError, setClaimError] = useState(null)
  const [findings, setFindings] = useState('')
  const [recommendedAmount, setRecommendedAmount] = useState('')
  const [remarks, setRemarks] = useState('')
  const [reserveAmount, setReserveAmount] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      setListLoading(true)
      setListError(null)
      try {
        const [investigationRows, branchRows] = await Promise.all([
          getInvestigations(),
          getBranches(),
        ])
        if (!active) return
        setRows(Array.isArray(investigationRows) ? investigationRows : [])
        setBranches(Array.isArray(branchRows) ? branchRows : [])
      } catch (requestError) {
        if (active) setListError(requestError)
      } finally {
        if (active) setListLoading(false)
      }
    }, 0)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [listVersion])

  async function openClaim(id) {
    setClaimId(String(id))
    setClaimLoading(true)
    setClaim(null)
    setClaimError(null)
    setFeedback(null)
    try {
      setClaim(await getClaim(id))
    } catch (requestError) {
      setClaimError(requestError)
    } finally {
      setClaimLoading(false)
    }
  }

  async function loadClaim(event) {
    event.preventDefault()
    const normalizedClaimId = claimId.trim()
    if (!/^[1-9]\d*$/.test(normalizedClaimId)) {
      setClaim(null)
      setClaimError(new Error('Enter a valid positive claim ID.'))
      return
    }

    await openClaim(Number(normalizedClaimId))
  }

  async function save(event) {
    event.preventDefault()
    if (!claim || claim.status !== 'Under Investigation') return

    setBusy(true)
    setFeedback(null)
    try {
      await saveInvestigation(claim.claimId, {
        findings,
        recommendedAmount: Number(recommendedAmount),
        remarks,
      })
      setFeedback({ type: 'success', message: 'Investigation saved.' })
      setListVersion((current) => current + 1)
    } catch (requestError) {
      setFeedback({ type: 'error', error: requestError })
    } finally {
      setBusy(false)
    }
  }

  async function submitReserve(event) {
    event.preventDefault()
    if (!claim || claim.status !== 'Under Investigation') return
    if (!claim.rowVersion) {
      setFeedback({
        type: 'error',
        error: new Error('The claim response did not include a rowVersion. Reload the claim before submitting.'),
      })
      return
    }

    setBusy(true)
    setFeedback(null)
    try {
      const result = await submitInvestigation(claim.claimId, {
        reserveAmount: Number(reserveAmount),
        rowVersion: claim.rowVersion,
      })
      setClaim((current) => current && ({ ...current, status: result.claimStatus }))
      setFeedback({ type: 'success', message: 'Investigation submitted for approval.' })
      setListVersion((current) => current + 1)
    } catch (requestError) {
      setFeedback({ type: 'error', error: requestError })
    } finally {
      setBusy(false)
    }
  }

  const canAct = claim?.status === 'Under Investigation'

  return (
    <section>
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Assigned adjuster</p>
        <h1 className="mt-1 text-2xl font-bold">Investigation</h1>
        <p className="mt-2 text-sm text-slate-500">
          Claims assigned to you. Open one from the list. You do not need the claim ID.
        </p>
      </div>

      {listError && (
        <p className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {listError.message}
        </p>
      )}

      <section className="mb-6 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold">Your investigations</h2>
          {!listLoading && !listError && (
            <span className="text-sm text-slate-500">{rows.length} claims</span>
          )}
        </div>
        {listLoading ? (
          <p className="p-6 text-sm text-slate-500">Loading investigations…</p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No claims are assigned to you.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Claim number</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Investigation</th>
                  <th className="px-5 py-3 font-semibold">Recommended</th>
                  <th className="px-5 py-3 font-semibold">Reserve</th>
                  <th className="px-5 py-3 font-semibold">Branch</th>
                  <th className="px-5 py-3 font-semibold"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const branch = branches.find(
                    (item) => Number(item.branchId) === Number(row.branchId)
                  )
                  return (
                    <tr className="border-t border-slate-200 text-slate-700 hover:bg-slate-50" key={row.claimId}>
                      <td className="px-5 py-4 font-semibold text-blue-700">{row.claimNumber}</td>
                      <td className="px-5 py-4">{statusLabel(row.claimStatus)}</td>
                      <td className="px-5 py-4">{row.investigationStatus || 'Not started'}</td>
                      <td className="px-5 py-4">{formatMoney(row.recommendedAmount)}</td>
                      <td className="px-5 py-4">{formatMoney(row.reserveAmount)}</td>
                      <td className="px-5 py-4">{branch?.branchName || `Branch ${row.branchId}`}</td>
                      <td className="px-5 py-4">
                        <button
                          className="font-semibold text-blue-700 hover:underline disabled:opacity-50"
                          disabled={claimLoading || busy}
                          onClick={() => openClaim(row.claimId)}
                          type="button"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <form className="mb-6 max-w-xl rounded-lg border border-slate-200 bg-white p-5" onSubmit={loadClaim}>
        <label className="block text-sm font-semibold" htmlFor="investigationClaimId">Or open by claim ID</label>
        <div className="mt-1 flex gap-2">
          <input
            id="investigationClaimId"
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2"
            inputMode="numeric"
            value={claimId}
            onChange={(event) => {
              setClaimId(event.target.value)
              setClaim(null)
              setClaimError(null)
              setFeedback(null)
            }}
            required
          />
          <button
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            disabled={claimLoading || busy}
            type="submit"
          >
            {claimLoading ? 'Loading...' : 'Load claim'}
          </button>
        </div>
        {claimError && <p className="mt-3 text-sm text-rose-700" role="alert">{claimError.message}</p>}
      </form>

      {claim && (
        <>
          <div className="mb-6 rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Claim {claim.claimNumber}
            </p>
            <p className="mt-1 text-lg font-semibold">Current status: {claim.status}</p>
          </div>

          <ConflictNotice
            error={feedback?.type === 'error' && feedback.error.status === 409 ? feedback.error : null}
            onReload={loadClaim}
            busy={busy || claimLoading}
          />
          {feedback?.type === 'success' && (
            <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700" role="status">
              {feedback.message}
            </p>
          )}
          {feedback?.type === 'error' && feedback.error.status !== 409 && (
            <p className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
              {feedback.error.message}
            </p>
          )}

          {canAct ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <form className="rounded-lg border border-slate-200 bg-white p-5" onSubmit={save}>
                <h2 className="mb-4 text-lg font-bold">Investigation findings</h2>
                <label className="block text-sm font-semibold" htmlFor="findings">Findings</label>
                <textarea
                  id="findings"
                  className="mt-1 min-h-28 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={findings}
                  onChange={(event) => setFindings(event.target.value)}
                  required
                />
                <label className="mt-4 block text-sm font-semibold" htmlFor="recommendedAmount">Recommended amount</label>
                <input
                  id="recommendedAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={recommendedAmount}
                  onChange={(event) => setRecommendedAmount(event.target.value)}
                  required
                />
                <label className="mt-4 block text-sm font-semibold" htmlFor="remarks">Remarks</label>
                <textarea
                  id="remarks"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                />
                <button
                  className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  disabled={busy}
                  type="submit"
                >
                  Save investigation
                </button>
              </form>

              <form className="h-fit rounded-lg border border-slate-200 bg-white p-5" onSubmit={submitReserve}>
                <h2 className="mb-4 text-lg font-bold">Submit reserve</h2>
                <p className="mb-4 text-sm text-slate-600">
                  The current claim version will be sent automatically when you submit.
                </p>
                <label className="block text-sm font-semibold" htmlFor="reserveAmount">Reserve amount</label>
                <input
                  id="reserveAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={reserveAmount}
                  onChange={(event) => setReserveAmount(event.target.value)}
                  required
                />
                <button
                  className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  disabled={busy || !claim.rowVersion}
                  type="submit"
                >
                  Submit investigation
                </button>
              </form>
            </div>
          ) : (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="status">
              Investigation actions are available only while the claim is Under Investigation.
            </p>
          )}
        </>
      )}
    </section>
  )
}
