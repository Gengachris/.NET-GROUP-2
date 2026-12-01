import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function ClaimsPage() {
  const [claimId, setClaimId] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  function submit(event) {
    event.preventDefault()
    if (!/^[1-9]\d*$/.test(claimId.trim())) {
      setError('Enter a valid claim ID.')
      return
    }
    setError('')
    navigate(`/claims/${claimId.trim()}`)
  }

  return (
    <section className="min-h-screen bg-slate-50 p-6 text-slate-800 lg:p-11">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Claim file</p>
        <h1 className="mt-1 text-2xl font-bold">Claims</h1>
      </div>
      <form className="max-w-xl rounded-lg border border-slate-200 bg-white p-5" onSubmit={submit}>
        <label className="block text-sm font-semibold" htmlFor="claim-id">Claim ID</label>
        <div className="mt-2 flex gap-2">
          <input
            id="claim-id"
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2"
            inputMode="numeric"
            value={claimId}
            onChange={(event) => setClaimId(event.target.value)}
            placeholder="Example: 142"
          />
          <button className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white" type="submit">
            Open
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-rose-600" role="alert">{error}</p>}
      </form>
      <p className="mt-5 max-w-2xl text-sm text-slate-500">
        Enter a claim ID to open its details, review the current status, and take an available next action.
      </p>
      <button
        className="mt-4 text-sm font-semibold text-blue-600"
        onClick={() => navigate('/')}
        type="button"
      >
        Back to dashboard
      </button>
    </section>
  )
}
