import { useState } from 'react'
import { saveInvestigation, submitInvestigation } from '../service/api'
import ConflictNotice from '../components/ConflictNotice'

export default function InvestigationPage() {
  const [claimId, setClaimId] = useState('')
  const [rowVersion, setRowVersion] = useState('')
  const [findings, setFindings] = useState('')
  const [recommendedAmount, setRecommendedAmount] = useState('')
  const [remarks, setRemarks] = useState('')
  const [reserveAmount, setReserveAmount] = useState('')
  const [reserveEntered, setReserveEntered] = useState(false)
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      await saveInvestigation(Number(claimId), {
        findings,
        recommendedAmount: Number(recommendedAmount),
        remarks,
      })
      setMessage({ message: 'Investigation saved.' })
    } catch (requestError) {
      setMessage(requestError)
    } finally {
      setBusy(false)
    }
  }

  async function submitReserve(event) {
    event.preventDefault()
    if (reserveEntered) {
      setMessage(new Error('The reserve has already been entered.'))
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      await submitInvestigation(Number(claimId), {
        reserveAmount: Number(reserveAmount),
        rowVersion,
      })
      setReserveEntered(true)
      setMessage({ message: 'Investigation submitted for approval.' })
    } catch (requestError) {
      setMessage(requestError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Assigned adjuster</p>
        <h1 className="mt-1 text-2xl font-bold">Investigation</h1>
      </div>
      <ConflictNotice error={message?.status ? message : null} onReload={() => window.location.reload()} busy={busy} />
      {message && !message.status && <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message.message}</p>}
      {message?.status && message.status !== 409 && <p className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{message.message}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <form className="rounded-lg border border-slate-200 bg-white p-5" onSubmit={save}>
          <label className="block text-sm font-semibold" htmlFor="investigationClaimId">Claim ID</label>
          <input id="investigationClaimId" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={claimId} onChange={(event) => setClaimId(event.target.value)} required />
          <label className="mt-4 block text-sm font-semibold" htmlFor="findings">Findings</label>
          <textarea id="findings" className="mt-1 min-h-28 w-full rounded-md border border-slate-300 px-3 py-2" value={findings} onChange={(event) => setFindings(event.target.value)} required />
          <label className="mt-4 block text-sm font-semibold" htmlFor="recommendedAmount">Recommended amount</label>
          <input id="recommendedAmount" type="number" min="0.01" step="0.01" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={recommendedAmount} onChange={(event) => setRecommendedAmount(event.target.value)} required />
          <label className="mt-4 block text-sm font-semibold" htmlFor="remarks">Remarks</label>
          <textarea id="remarks" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={remarks} onChange={(event) => setRemarks(event.target.value)} />
          <button className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy} type="submit">Save investigation</button>
        </form>

        <form className="h-fit rounded-lg border border-slate-200 bg-white p-5" onSubmit={submitReserve}>
          <h2 className="mb-4 text-lg font-bold">Submit reserve</h2>
          <label className="block text-sm font-semibold" htmlFor="rowVersion">Base64 rowVersion from claim</label>
          <input id="rowVersion" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={rowVersion} onChange={(event) => setRowVersion(event.target.value)} required />
          <label className="mt-4 block text-sm font-semibold" htmlFor="reserveAmount">Reserve amount</label>
          <input id="reserveAmount" type="number" min="0.01" step="0.01" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={reserveAmount} onChange={(event) => setReserveAmount(event.target.value)} required disabled={reserveEntered} />
          <button className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy || reserveEntered} type="submit">
            {reserveEntered ? 'Reserve submitted' : 'Submit investigation'}
          </button>
        </form>
      </div>
    </section>
  )
}
