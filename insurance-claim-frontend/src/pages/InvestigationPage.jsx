import { useState } from 'react'
import { saveInvestigation, submitInvestigation, getClaim } from '../service/api'
import ConflictNotice from '../components/ConflictNotice'

export default function InvestigationPage() {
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

  async function loadClaim(event) {
    event.preventDefault()
    const normalizedClaimId = claimId.trim()
    if (!/^[1-9]\d*$/.test(normalizedClaimId)) {
      setClaim(null)
      setClaimError(new Error('Enter a valid positive claim ID.'))
      return
    }

    setClaimLoading(true)
    setClaim(null)
    setClaimError(null)
    setFeedback(null)
    try {
      const result = await getClaim(Number(normalizedClaimId))
      setClaim(result)
    } catch (requestError) {
      setClaimError(requestError)
    } finally {
      setClaimLoading(false)
    }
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
      </div>

      <form className="mb-6 max-w-xl rounded-lg border border-slate-200 bg-white p-5" onSubmit={loadClaim}>
        <label className="block text-sm font-semibold" htmlFor="investigationClaimId">Claim ID</label>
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
