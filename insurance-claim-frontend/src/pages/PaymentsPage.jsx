import { useEffect, useState } from 'react'
import {
  confirmPayment,
  deletePayment,
  getClaimPayments,
  getEligiblePayments,
  getPaymentReceipt,
  recordPayment,
  searchPayments,
} from '../service/api.js'
import { formatMoney, statusLabel } from '../utils/status.js'

const READ_ROLES = ['Administrator', 'Claims Manager', 'Finance Officer']
const WRITE_ROLES = ['Administrator', 'Finance Officer']
const METHODS = ['Mobile Money', 'Bank transfer', 'Cash']

function formatWhen(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

export default function PaymentsPage() {
  const role = localStorage.getItem('role')
  const canRead = READ_ROLES.includes(role)
  const canWrite = WRITE_ROLES.includes(role)

  const [claims, setClaims] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [searching, setSearching] = useState(false)
  const [listError, setListError] = useState('')
  const [loadingList, setLoadingList] = useState(canRead)

  const [detail, setDetail] = useState(null)
  const [detailError, setDetailError] = useState('')
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [form, setForm] = useState({
    amount: '',
    payeeName: '',
    phone: '',
    paymentMethod: 'Mobile Money',
  })
  const [references, setReferences] = useState({})
  const [actionError, setActionError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState(null)

  async function loadList(term = '') {
    const rows = term
      ? await searchPayments(term)
      : await getEligiblePayments()
    setClaims(Array.isArray(rows) ? rows : [])
  }

  useEffect(() => {
    if (!canRead) return
    let active = true
    loadList()
      .catch((error) => {
        if (active) setListError(error.message)
      })
      .finally(() => {
        if (active) setLoadingList(false)
      })
    return () => {
      active = false
    }
  }, [canRead])

  async function openClaim(claimId) {
    setLoadingDetail(true)
    setDetailError('')
    setActionError('')
    setMessage('')
    setReceipt(null)
    try {
      setDetail(await getClaimPayments(claimId))
    } catch (error) {
      setDetail(null)
      setDetailError(error.message)
    } finally {
      setLoadingDetail(false)
    }
  }

  async function refreshAfterChange(claimId) {
    const [row] = await Promise.all([
      getClaimPayments(claimId),
      loadList(searching ? searchTerm.trim() : ''),
    ])
    setDetail(row)
  }

  async function onSearch(event) {
    event.preventDefault()
    const term = searchTerm.trim()
    if (!term) {
      setListError('Enter a claim number or a transaction reference.')
      return
    }
    setLoadingList(true)
    setListError('')
    setSearching(true)
    try {
      await loadList(term)
    } catch (error) {
      setListError(error.message)
    } finally {
      setLoadingList(false)
    }
  }

  async function showPayableClaims() {
    setSearchTerm('')
    setSearching(false)
    setLoadingList(true)
    setListError('')
    try {
      await loadList()
    } catch (error) {
      setListError(error.message)
    } finally {
      setLoadingList(false)
    }
  }

  async function onRecord(event) {
    event.preventDefault()
    if (!detail || busy) return
    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setActionError('The amount must be greater than zero.')
      return
    }
    if (!form.payeeName.trim()) {
      setActionError('The payee name is required.')
      return
    }
    if (form.phone.trim().length > 50) {
      setActionError('The phone number cannot be longer than 50 characters.')
      return
    }

    setBusy(true)
    setActionError('')
    setMessage('')
    try {
      await recordPayment(detail.claimId, {
        amount,
        payeeName: form.payeeName.trim(),
        phone: form.phone.trim() || null,
        paymentMethod: form.paymentMethod,
      })
      setForm((current) => ({ ...current, amount: '' }))
      await refreshAfterChange(detail.claimId)
      setMessage('The payment was recorded as Pending. It is not paid until a finance officer confirms it.')
    } catch (error) {
      setActionError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function onConfirm(paymentId) {
    if (!detail?.rowVersion || busy) return
    setBusy(true)
    setActionError('')
    setMessage('')
    try {
      await confirmPayment(paymentId, {
        rowVersion: detail.rowVersion,
        transactionReference: (references[paymentId] || '').trim() || null,
      })
      await refreshAfterChange(detail.claimId)
      setMessage('The payment was confirmed.')
    } catch (error) {
      setActionError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function onDelete(paymentId) {
    if (!detail || busy) return
    if (!window.confirm('Delete this pending payment?')) return
    setBusy(true)
    setActionError('')
    setMessage('')
    try {
      await deletePayment(paymentId)
      await refreshAfterChange(detail.claimId)
      setMessage('The pending payment was deleted.')
    } catch (error) {
      setActionError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function onReceipt(paymentId) {
    setBusy(true)
    setActionError('')
    try {
      setReceipt(await getPaymentReceipt(paymentId))
    } catch (error) {
      setReceipt(null)
      setActionError(error.message)
    } finally {
      setBusy(false)
    }
  }

  if (!canRead) {
    return (
      <section className="min-h-screen bg-slate-50 p-6 text-slate-800 lg:p-11">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Claim file</p>
        <h1 className="mt-1 text-2xl font-bold">Payments</h1>
        <p className="mt-4 max-w-xl text-sm text-slate-600">
          Only an administrator, a claims manager, or a finance officer can open payments.
        </p>
      </section>
    )
  }

  const canRecord = canWrite
    && detail
    && (detail.status === 'Approved' || detail.status === 'Partially Paid')

  return (
    <section className="min-h-screen bg-slate-50 p-6 text-slate-800 lg:p-11">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Claim file</p>
        <h1 className="mt-1 text-2xl font-bold">Payments</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-500">
          {canWrite
            ? 'Record a payment as Pending, then confirm it. The amount still open is the payable amount minus pending and confirmed payments.'
            : 'You can read payments. An administrator or a finance officer records and confirms them.'}
        </p>
      </div>

      <form
        className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-5"
        onSubmit={onSearch}
      >
        <label className="block min-w-64 flex-1 text-sm font-semibold">
          Claim number or transaction reference
          <input
            className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
            onChange={(event) => setSearchTerm(event.target.value)}
            value={searchTerm}
          />
        </label>
        <button className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700" type="submit">
          Search
        </button>
        <button
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
          onClick={showPayableClaims}
          type="button"
        >
          Claims that can be paid
        </button>
      </form>

      {listError && (
        <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {listError}
        </p>
      )}

      <section className="mb-6 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold">{searching ? 'Search results' : 'Claims that can be paid'}</h2>
        </div>
        {loadingList ? (
          <p className="p-6 text-sm text-slate-500">Loading payments…</p>
        ) : claims.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">
            {searching ? 'Nothing matched that search.' : 'No approved claim is waiting for a payment.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Claim number</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Payable</th>
                  <th className="px-5 py-3 font-semibold">Pending</th>
                  <th className="px-5 py-3 font-semibold">Confirmed</th>
                  <th className="px-5 py-3 font-semibold">Still open</th>
                  <th className="px-5 py-3 font-semibold"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {claims.map((claim) => (
                  <tr className="border-t border-slate-200 hover:bg-slate-50" key={claim.claimId}>
                    <td className="px-5 py-4 font-semibold text-blue-700">{claim.claimNumber}</td>
                    <td className="px-5 py-4">{statusLabel(claim.status)}</td>
                    <td className="px-5 py-4">{formatMoney(claim.payableAmount)}</td>
                    <td className="px-5 py-4">{formatMoney(claim.pendingTotal)}</td>
                    <td className="px-5 py-4">{formatMoney(claim.confirmedTotal)}</td>
                    <td className="px-5 py-4">{formatMoney(claim.remaining)}</td>
                    <td className="px-5 py-4">
                      <button
                        className="font-semibold text-blue-700 hover:underline"
                        onClick={() => openClaim(claim.claimId)}
                        type="button"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detailError && (
        <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {detailError}
        </p>
      )}
      {loadingDetail && <p className="text-sm text-slate-500">Loading the claim…</p>}

      {detail && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold">{detail.claimNumber}</h2>
          <p className="mt-1 text-sm text-slate-500">{statusLabel(detail.status)}</p>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-slate-500">Payable</dt>
              <dd className="font-semibold">{formatMoney(detail.payableAmount)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Pending</dt>
              <dd className="font-semibold">{formatMoney(detail.pendingTotal)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Confirmed</dt>
              <dd className="font-semibold">{formatMoney(detail.confirmedTotal)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Still open</dt>
              <dd className="font-semibold">{formatMoney(detail.remaining)}</dd>
            </div>
          </dl>

          {message && (
            <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
              {message}
            </p>
          )}
          {actionError && (
            <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">
              {actionError}
            </p>
          )}

          {canRecord && (
            <form className="mt-5 grid gap-4 border-t border-slate-200 pt-5 md:grid-cols-2" onSubmit={onRecord}>
              <h3 className="md:col-span-2 font-bold">Record a pending payment</h3>
              <label className="block text-sm font-semibold">
                Amount
                <input
                  className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
                  min="0.01"
                  onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                  step="0.01"
                  type="number"
                  value={form.amount}
                />
              </label>
              <label className="block text-sm font-semibold">
                Payee name
                <input
                  className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
                  onChange={(event) => setForm((current) => ({ ...current, payeeName: event.target.value }))}
                  value={form.payeeName}
                />
              </label>
              <label className="block text-sm font-semibold">
                Method
                <select
                  className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-normal"
                  onChange={(event) => setForm((current) => ({ ...current, paymentMethod: event.target.value }))}
                  value={form.paymentMethod}
                >
                  {METHODS.map((method) => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Mobile money number
                <input
                  className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
                  maxLength={50}
                  onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                  placeholder="Optional. Leave blank for cash or a bank transfer."
                  value={form.phone}
                />
              </label>
              <div className="md:col-span-2">
                <button
                  className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  disabled={busy}
                  type="submit"
                >
                  Record payment
                </button>
              </div>
            </form>
          )}

          {canWrite && detail && !canRecord && (
            <p className="mt-5 border-t border-slate-200 pt-5 text-sm text-slate-600">
              A payment can only be recorded on an approved or partially paid claim.
            </p>
          )}

          <div className="mt-6">
            <h3 className="font-bold">Pending</h3>
            {detail.pending?.length ? (
              <ul className="mt-3 grid gap-3">
                {detail.pending.map((payment) => (
                  <li className="rounded-md border border-slate-200 p-3 text-sm" key={payment.paymentId}>
                    <p className="font-semibold">{formatMoney(payment.amount)} · {payment.paymentMethod}</p>
                    <p className="text-slate-600">
                      {payment.payeeName || 'No payee name'}
                      {payment.phone ? ` · ${payment.phone}` : ''}
                      {' · '}
                      {formatWhen(payment.paymentDate)}
                    </p>
                    {canWrite && (
                      <div className="mt-3 flex flex-wrap items-end gap-2">
                        <label className="block text-sm font-semibold">
                          Transaction reference
                          <input
                            className="mt-1 block rounded-md border border-slate-300 px-3 py-2 font-normal"
                            onChange={(event) => setReferences((current) => ({
                              ...current,
                              [payment.paymentId]: event.target.value,
                            }))}
                            value={references[payment.paymentId] || ''}
                          />
                        </label>
                        <button
                          className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                          disabled={busy || !detail.rowVersion}
                          onClick={() => onConfirm(payment.paymentId)}
                          type="button"
                        >
                          Confirm
                        </button>
                        <button
                          className="rounded-md border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50"
                          disabled={busy}
                          onClick={() => onDelete(payment.paymentId)}
                          type="button"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No pending payment.</p>
            )}
          </div>

          <div className="mt-6">
            <h3 className="font-bold">Confirmed</h3>
            {detail.confirmed?.length ? (
              <ul className="mt-3 grid gap-3">
                {detail.confirmed.map((payment) => (
                  <li className="rounded-md border border-slate-200 p-3 text-sm" key={payment.paymentId}>
                    <p className="font-semibold">{formatMoney(payment.amount)} · {payment.paymentMethod}</p>
                    <p className="text-slate-600">
                      {payment.payeeName || 'No payee name'}
                      {payment.phone ? ` · ${payment.phone}` : ''}
                      {payment.transactionReference ? ` · ${payment.transactionReference}` : ''}
                      {' · '}
                      {formatWhen(payment.confirmedAt || payment.paymentDate)}
                    </p>
                    <button
                      className="mt-2 font-semibold text-blue-700 hover:underline disabled:opacity-50"
                      disabled={busy}
                      onClick={() => onReceipt(payment.paymentId)}
                      type="button"
                    >
                      Receipt
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No confirmed payment.</p>
            )}
          </div>

          {receipt && (
            <div className="mt-6 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm">
              <h3 className="font-bold">Receipt {receipt.paymentId}</h3>
              <p className="mt-2">{receipt.claimNumber} · {formatMoney(receipt.amount)} · {receipt.paymentMethod}</p>
              <p>{receipt.payeeName}{receipt.phone ? ` · ${receipt.phone}` : ''}</p>
              <p>Reference: {receipt.transactionReference || '—'}</p>
              <p>Confirmed by {receipt.confirmedByName || '—'} on {formatWhen(receipt.confirmedAt)}</p>
            </div>
          )}
        </section>
      )}
    </section>
  )
}
