import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  addClaimNote,
  assignClaimAdjuster,
  getAdjusters,
  getClaim,
  getClaimCover,
  updateClaimStatus,
  uploadEvidence,
} from '../service/api.js'
import ConflictNotice from '../components/ConflictNotice.jsx'
import { LoadingPanel } from '../components/LoadingError.jsx'
import { formatMoney, statusLabel } from '../utils/status.js'

const STATUS_ACTIONS = {
  Submitted: [
    { status: 'Under Review', label: 'Move to Under Review' },
    { status: 'Rejected', label: 'Decline' },
  ],
  'Under Review': [
    { status: 'Pending Documents', label: 'Request documents' },
    { status: 'Rejected', label: 'Decline' },
  ],
  'Pending Documents': [
    { status: 'Under Review', label: 'Return to Under Review' },
  ],
}

const MAX_FILE_SIZE = 10 * 1024 * 1024
const ALLOWED_FILE_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png']

export default function ClaimDetailPage() {
  const { claimId } = useParams()
  const [claim, setClaim] = useState(null)
  const [cover, setCover] = useState(null)
  const [coverError, setCoverError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [remarks, setRemarks] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [file, setFile] = useState(null)
  const [uploaded, setUploaded] = useState([])
  const [noteText, setNoteText] = useState('')
  const [savedNotes, setSavedNotes] = useState({ claimId: null, items: [] })
  const [adjusters, setAdjusters] = useState([])
  const [selectedAdjusterId, setSelectedAdjusterId] = useState('')
  const [assignmentLoading, setAssignmentLoading] = useState(false)
  const [assignmentError, setAssignmentError] = useState('')
  const [assignmentNotice, setAssignmentNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!/^[1-9]\d*$/.test(claimId || '')) {
      setError(new Error('Enter a valid claim ID.'))
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    setActionError(null)
    setAssignmentError('')
    setAssignmentNotice('')
    setAssignmentLoading(false)
    setAdjusters([])
    setSelectedAdjusterId('')
    try {
      const claimData = await getClaim(Number(claimId))
      setClaim(claimData)

      const canManageClaims = ['Administrator', 'Claims Manager']
        .includes(localStorage.getItem('role'))
      const hasAssignmentContext =
        Object.prototype.hasOwnProperty.call(claimData, 'branchId') &&
        Object.prototype.hasOwnProperty.call(claimData, 'adjusterId') &&
        Number.isSafeInteger(Number(claimData.branchId)) &&
        Number(claimData.branchId) > 0

      if (
        canManageClaims &&
        claimData.status === 'Under Review' &&
        hasAssignmentContext &&
        claimData.adjusterId === null
      ) {
        setAssignmentLoading(true)
        try {
          const rows = await getAdjusters(claimData.branchId)
          setAdjusters(rows.filter((adjuster) =>
            adjuster.isActive &&
            Number(adjuster.branchId) === Number(claimData.branchId)
          ))
        } catch (requestError) {
          setAssignmentError(`Eligible adjusters could not be loaded: ${requestError.message}`)
        } finally {
          setAssignmentLoading(false)
        }
      } else if (
        canManageClaims &&
        claimData.status === 'Under Review' &&
        !hasAssignmentContext
      ) {
        setAssignmentError(
          'Assignment is unavailable because this API response is missing a valid branchId or adjusterId. Update the claim API before assigning.'
        )
      }

      try {
        setCover(await getClaimCover(Number(claimId)))
        setCoverError(null)
      } catch (coverRequestError) {
        setCover(null)
        setCoverError(coverRequestError)
      }
    } catch (requestError) {
      setClaim(null)
      setCover(null)
      setCoverError(null)
      setError(requestError)
    } finally {
      setLoading(false)
    }
  }, [claimId])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  async function changeStatus(status) {
    if (!claim) return
    if (status === 'Rejected' && !rejectionReason.trim()) {
      setActionError(new Error('A declined claim needs a reason.'))
      return
    }

    setBusy(true)
    setActionError(null)
    try {
      const result = await updateClaimStatus(claim.claimId, {
        status,
        remarks: remarks.trim() || null,
        rejectionReason: status === 'Rejected' ? rejectionReason.trim() : null,
        rowVersion: claim.rowVersion,
      })
      setClaim((current) => current && ({
        ...current,
        status: result.status,
        rowVersion: result.rowVersion,
      }))
    } catch (requestError) {
      setActionError(requestError)
    } finally {
      setBusy(false)
    }
  }

  async function assignAdjuster(event) {
    event.preventDefault()
    if (!claim || !claim.rowVersion || !selectedAdjusterId) return

    setBusy(true)
    setActionError(null)
    setAssignmentError('')
    setAssignmentNotice('')
    try {
      const result = await assignClaimAdjuster(claim.claimId, {
        adjusterId: Number(selectedAdjusterId),
        rowVersion: claim.rowVersion,
      })
      setClaim((current) => current && ({
        ...current,
        adjusterId: result.adjusterId,
        status: result.status,
        rowVersion: result.rowVersion,
      }))
      setAssignmentNotice(`Adjuster assigned. Claim status is now ${statusLabel(result.status)}.`)
    } catch (requestError) {
      setActionError(requestError)
    } finally {
      setBusy(false)
    }
  }

  async function upload(event) {
    event.preventDefault()
    if (!claim) return
    if (!file) {
      setActionError(new Error('Choose a pdf, jpg, or png file.'))
      return
    }

    const extension = file.name.split('.').pop()?.toLowerCase()
    if (!ALLOWED_FILE_EXTENSIONS.includes(extension)) {
      setActionError(new Error('The file must be a pdf, jpg, or png.'))
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setActionError(new Error('The file must be 10 MB or smaller.'))
      return
    }

    setBusy(true)
    setActionError(null)
    try {
      const result = await uploadEvidence(claim.claimId, file)
      setUploaded((current) => [result, ...current])
      setFile(null)
    } catch (requestError) {
      setActionError(requestError)
    } finally {
      setBusy(false)
    }
  }

  async function saveNote(event) {
    event.preventDefault()
    if (!claim) return

    const note = noteText.trim()
    if (!note) {
      setActionError(new Error('Enter a note before saving.'))
      return
    }

    setBusy(true)
    setActionError(null)
    try {
      const result = await addClaimNote(claim.claimId, { note })
      setSavedNotes((current) => ({
        claimId: claim.claimId,
        items: [
          result,
          ...(current.claimId === claim.claimId ? current.items : []),
        ],
      }))
      setNoteText('')
    } catch (requestError) {
      setActionError(requestError)
    } finally {
      setBusy(false)
    }
  }

  const availableActions = claim ? STATUS_ACTIONS[claim.status] || [] : []
  const currentVisitNotes = savedNotes.claimId === claim?.claimId
    ? savedNotes.items
    : []
  const canManageClaims = ['Administrator', 'Claims Manager']
    .includes(localStorage.getItem('role'))
  const hasAssignmentContext = claim &&
    Object.prototype.hasOwnProperty.call(claim, 'branchId') &&
    Object.prototype.hasOwnProperty.call(claim, 'adjusterId') &&
    Number.isSafeInteger(Number(claim.branchId)) &&
    Number(claim.branchId) > 0
  const canAssignAdjuster = canManageClaims &&
    claim?.status === 'Under Review' &&
    hasAssignmentContext &&
    claim.adjusterId === null

  return (
    <section>
      <LoadingPanel loading={loading} error={error}>
        {claim && (
          <>
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Claim {claim.claimNumber}
                </p>
                <h1 className="mt-1 text-2xl font-bold">{statusLabel(claim.status)}</h1>
              </div>
              {cover && (
                <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
                  Cover left <strong className="ml-2">{formatMoney(cover.coverLeft)}</strong>
                </div>
              )}
            </div>

            {coverError && (
              <p className="mb-5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
                Cover information could not be loaded: {coverError.message}
              </p>
            )}
            <ConflictNotice error={actionError} onReload={load} busy={busy} />
            {assignmentNotice && (
              <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700" role="status">
                {assignmentNotice}
              </p>
            )}

            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <h2 className="mb-4 text-lg font-bold">Claim details</h2>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs uppercase text-slate-400">Claim ID</dt>
                    <dd className="mt-1 font-semibold">{claim.claimId}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-slate-400">Claim number</dt>
                    <dd className="mt-1 font-semibold">{claim.claimNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-slate-400">Status</dt>
                    <dd className="mt-1 font-semibold">{statusLabel(claim.status)}</dd>
                  </div>
                  {claim.rejectionReason && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs uppercase text-slate-400">Decline reason</dt>
                      <dd className="mt-1">{claim.rejectionReason}</dd>
                    </div>
                  )}
                </dl>

                <div className="mt-6 border-t border-slate-200 pt-5">
                  <h3 className="mb-3 font-bold">Change status</h3>
                  {claim.status === 'Pending Documents' && (
                    <p className="mb-3 text-sm text-slate-600">
                      Upload evidence before returning this claim to review.
                    </p>
                  )}
                  {availableActions.length > 0 ? (
                    <>
                      <label className="block text-sm" htmlFor="remarks">Remarks</label>
                      <textarea
                        id="remarks"
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                        rows="3"
                        value={remarks}
                        onChange={(event) => setRemarks(event.target.value)}
                      />
                      <label className="mt-4 block text-sm" htmlFor="rejectionReason">Decline reason</label>
                      <input
                        id="rejectionReason"
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                        value={rejectionReason}
                        onChange={(event) => setRejectionReason(event.target.value)}
                      />
                      <div className="mt-4 flex flex-wrap gap-2">
                        {availableActions.map((action) => (
                          <button
                            key={action.status}
                            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                            onClick={() => changeStatus(action.status)}
                            disabled={busy}
                            type="button"
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No status changes are available from this status on this screen.
                    </p>
                  )}
                </div>

                {canManageClaims && claim.status === 'Under Review' && (
                  <div className="mt-6 border-t border-slate-200 pt-5">
                    <h3 className="font-bold">Assign adjuster</h3>
                    {assignmentError && (
                      <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
                        {assignmentError}
                      </p>
                    )}
                    {canAssignAdjuster && (
                      assignmentLoading ? (
                        <p className="mt-3 text-sm text-slate-500">Loading active adjusters for this branch...</p>
                      ) : adjusters.length > 0 ? (
                        <form className="mt-3" onSubmit={assignAdjuster}>
                          <label className="block text-sm" htmlFor="claim-adjuster">
                            Active adjuster in this branch
                          </label>
                          <select
                            id="claim-adjuster"
                            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                            value={selectedAdjusterId}
                            onChange={(event) => setSelectedAdjusterId(event.target.value)}
                            disabled={busy}
                            required
                          >
                            <option value="">Select an adjuster</option>
                            {adjusters.map((adjuster) => (
                              <option key={adjuster.adjusterId} value={adjuster.adjusterId}>
                                {adjuster.firstName} {adjuster.lastName} · {adjuster.licenseNumber}
                              </option>
                            ))}
                          </select>
                          <button
                            className="mt-3 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                            type="submit"
                            disabled={busy || !claim.rowVersion || !selectedAdjusterId}
                          >
                            {busy ? 'Assigning...' : 'Assign adjuster'}
                          </button>
                        </form>
                      ) : (
                        <p className="mt-3 text-sm text-slate-500">
                          No active adjusters are available in this claim’s branch.
                        </p>
                      )
                    )}
                  </div>
                )}
              </div>

              <form className="h-fit rounded-lg border border-slate-200 bg-white p-5" onSubmit={upload}>
                <h2 className="mb-4 text-lg font-bold">Evidence</h2>
                <input
                  className="block w-full text-sm"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={(event) => setFile(event.target.files?.[0] || null)}
                />
                <button
                  className="mt-4 w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  disabled={busy}
                  type="submit"
                >
                  Upload evidence
                </button>
                {uploaded.length > 0 && (
                  <ul className="mt-5 grid gap-2">
                    {uploaded.map((row) => (
                      <li className="rounded-md bg-slate-50 px-3 py-2 text-sm" key={row.fileId}>
                        {row.originalName}
                      </li>
                    ))}
                  </ul>
                )}
              </form>
            </div>

            <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold">Diary notes</h2>
              <p className="mt-1 text-sm text-slate-500">
                Notes do not change the claim status. Earlier notes will appear when the API provides a notes-history endpoint.
              </p>
              <form className="mt-4" onSubmit={saveNote}>
                <label className="block text-sm font-semibold" htmlFor="claim-note">
                  Add a note
                </label>
                <textarea
                  id="claim-note"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  rows="3"
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  disabled={busy}
                  required
                />
                <button
                  className="mt-3 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  type="submit"
                  disabled={busy || !noteText.trim()}
                >
                  {busy ? 'Saving...' : 'Save note'}
                </button>
              </form>

              {currentVisitNotes.length > 0 ? (
                <ul className="mt-5 grid gap-3">
                  {currentVisitNotes.map((note) => (
                    <li className="rounded-md border border-slate-200 bg-slate-50 p-3" key={note.noteId}>
                      <p className="whitespace-pre-wrap text-sm">{note.note}</p>
                      <p className="mt-2 text-xs text-slate-500">
                        Saved by user {note.userId} · {new Date(note.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-slate-500">
                  No notes have been added during this visit.
                </p>
              )}
            </section>
          </>
        )}
      </LoadingPanel>
    </section>
  )
}
