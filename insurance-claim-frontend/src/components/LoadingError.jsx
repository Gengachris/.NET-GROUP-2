export function LoadingPanel({ loading, error, children }) {
  if (loading) {
    return <p className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading...</p>
  }

  if (error) {
    return (
      <p className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
        {error.message}
      </p>
    )
  }

  return children
}
