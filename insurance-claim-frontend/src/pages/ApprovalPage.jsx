import { useState } from 'react'
import { approveClaim, getClaim, getClaimCover } from '../service/api.js'
import ConflictNotice from '../components/ConflictNotice.jsx'
import { formatMoney, statusLabel } from '../utils/status.js'

export default function ApprovalPage() {
  const [claimId, setClaimId] = useState('')
  const [claim, setClaim] = useState(null)
  const [cover, setCover] = useState(null)
  const [loading, setLoading] = useState(false)
  const [coverError, setCoverError] = useState(null)
  const [error, setError] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [approvedAmount, setApprovedAmount] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadClaim(event) {
    if (event) event.preventDefault()
    const normalizedClaimId = claimId.trim()
    const numericClaimId = Number(normalizedClaimId)
    if (!/^[1-9]\d*$/.test(normalizedClaimId) || !Number.isSafeInteger(numericClaimId)) {
      setClaim(null)
      setCover(null)
      setError(new Error('Enter a valid positive claim ID.'))
      setCoverError(null)
      return
    }

    setLoading(true)
    setClaim(null)
    setCover(null)
    setError(null)
    setCoverError(null)
    setFeedback(null)
    setApprovedAmount('')

    try {
      const claimData = await getClaim(numericClaimId)
      setClaim(claimData)

      try {
        setCover(await getClaimCover(numericClaimId))
      } catch (requestError) {
        setCoverError(requestError)
      }
    } catch (requestError) {
      setError(requestError)
    } finally {
      setLoading(false)
    }
  }

  async function decide(event) {
    event.preventDefault()
    if (!claim || claim.status !== 'Pending Approval' || !claim.rowVersion || !cover) return

    setBusy(true)
    setError(null)
    setFeedback(null)
    try {
      const result = await approveClaim(claim.claimId, {
        approvedAmount: Number(approvedAmount),
        rowVersion: claim.rowVersion,
      })
      setClaim((current) => current && ({
        ...current,
        status: result.status,
        rowVersion: result.rowVersion,
        rejectionReason: result.rejectionReason,
      }))
      setFeedback({
        type: result.status === 'Approved' ? 'success' : 'info',
        result,
      })
    } catch (requestError) {
      setError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const canApprove = claim?.status === 'Pending Approval' && Boolean(claim.rowVersion) && Boolean(cover)

  return (
    <section>
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Claims decision</p>
        <h1 className="mt-1 text-2xl font-bold">Approval</h1>
      </div>

      <ConflictNotice
        error={error}
        onReload={() => loadClaim()}
        busy={busy || loading}
      />
      {error && error.status !== 409 && (
        <p className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {error.message}
        </p>
      )}
      {feedback && (
        <div
          className={`mb-5 rounded-lg border p-4 text-sm ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-300 bg-amber-50 text-amber-900'}`}
          role="status"
        >
          {feedback.type === 'success'
            ? 'Claim approved.'
            : `The claim was not approved. Its status is ${statusLabel(feedback.result.status)}${feedback.result.rejectionReason ? `: ${feedback.result.rejectionReason}` : '.'}`}
        </div>
      )}

      <form className="mb-6 flex max-w-xl gap-2" onSubmit={loadClaim}>
        <label className="sr-only" htmlFor="approvalClaimId">Claim ID</label>
        <input
          id="approvalClaimId"
          className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2"
          inputMode="numeric"
          value={claimId}
          onChange={(event) => {
            setClaimId(event.target.value)
            setClaim(null)
            setCover(null)
            setError(null)
            setCoverError(null)
            setFeedback(null)
          }}
          placeholder="Claim ID"
          disabled={loading || busy}
          required
        />
        <button
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          type="submit"
          disabled={loading || busy}
        >
          {loading ? 'Loading...' : 'Load claim'}
        </button>
      </form>

      {claim && (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold">{claim.claimNumber}</h2>
            <p className="mt-1 text-sm text-slate-500">
              Current status: {statusLabel(claim.status)}
            </p>

            {claim.status !== 'Pending Approval' && (
              <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" role="status">
                This claim is not waiting for approval, so no approval action is available.
              </p>
            )}

            {coverError && (
              <p className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">
                Cover information could not be loaded: {coverError.message}
              </p>
            )}

            {cover && (
              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-200 pt-5">
                <div>
                  <dt className="text-xs uppercase text-slate-400">Total cover</dt>
                  <dd className="mt-1 font-semibold">{formatMoney(cover.coverAmount)}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase text-slate-400">Cover used</dt>
                  <dd className="mt-1 font-semibold">{formatMoney(cover.coverUsed)}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase text-slate-400">Cover left</dt>
                  <dd className="mt-1 font-semibold">{formatMoney(cover.coverLeft)}</dd>
                </div>
              </dl>
            )}

            {feedback?.type === 'success' && (
              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-200 pt-5">
                <div>
                  <dt className="text-xs uppercase text-slate-400">Approved amount</dt>
                  <dd className="mt-1 font-semibold">{formatMoney(feedback.result.approvedAmount)}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase text-slate-400">Payable amount</dt>
                  <dd className="mt-1 font-semibold">{formatMoney(feedback.result.payableAmount)}</dd>
                </div>
              </dl>
            )}
          </div>

          {claim.status === 'Pending Approval' && (
            <form className="h-fit rounded-lg border border-slate-200 bg-white p-5" onSubmit={decide}>
              <label className="block text-sm font-semibold" htmlFor="approvedAmount">Approved amount</label>
              <input
                id="approvedAmount"
                type="number"
                min="0.01"
                step="0.01"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                value={approvedAmount}
                onChange={(event) => setApprovedAmount(event.target.value)}
                required
              />
              <button
                className="mt-5 w-full rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                disabled={busy || !canApprove}
                type="submit"
              >
                {busy ? 'Submitting...' : 'Approve claim'}
              </button>
              <p className="mt-3 text-xs text-slate-500">
                The API checks your approval limit, the policy excess, remaining cover, and whether you registered this claim.
              </p>
            </form>
          )}
        </div>
      )}
    </section>
  )
}
