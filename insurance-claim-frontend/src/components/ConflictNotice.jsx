export default function ConflictNotice({ error, onReload, busy = false }) {
  if (!error) return null

  return (
    <div className="mb-5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{error.message}</span>
        {error.status === 409 && (
          <button
            className="rounded-md border border-amber-400 bg-white px-3 py-2 font-semibold"
            onClick={onReload}
            disabled={busy}
            type="button"
          >
            Reload claim
          </button>
        )}
      </div>
    </div>
  )
}
