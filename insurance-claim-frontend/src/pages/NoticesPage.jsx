import { useCallback, useEffect, useState } from 'react'
import { getNotices, markNoticeAsRead } from '../service/api.js'
import { LoadingPanel } from '../components/LoadingError.jsx'

export default function NoticesPage() {
  const [notices, setNotices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [busyNoticeId, setBusyNoticeId] = useState(null)

  const loadNotices = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await getNotices()
      setNotices(Array.isArray(result) ? result : [])
    } catch (requestError) {
      setError(requestError)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadNotices()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadNotices])

  async function markRead(noticeId) {
    setBusyNoticeId(noticeId)
    setActionError(null)
    try {
      const updatedNotice = await markNoticeAsRead(noticeId)
      setNotices((current) => current.map((notice) => (
        notice.noticeId === noticeId ? updatedNotice : notice
      )))
      window.dispatchEvent(new Event('notices-updated'))
    } catch (requestError) {
      setActionError(requestError)
    } finally {
      setBusyNoticeId(null)
    }
  }

  return (
    <section>
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Inbox</p>
        <h1 className="mt-1 text-2xl font-bold">Notices</h1>
      </div>

      {actionError && (
        <p className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {actionError.message}
        </p>
      )}

      <LoadingPanel loading={loading} error={error}>
        {notices.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">
            No notices.
          </p>
        ) : (
          <div className="grid gap-3">
            {notices.map((notice) => (
              <article
                className={`rounded-lg border p-4 ${notice.isRead ? 'border-slate-200 bg-white' : 'border-blue-200 bg-blue-50'}`}
                key={notice.noticeId}
              >
                <p className="text-sm">{notice.message}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    {new Date(notice.createdAt).toLocaleString()}
                  </span>
                  {notice.isRead ? (
                    <span className="text-xs font-semibold text-slate-500">Read</span>
                  ) : (
                    <button
                      className="rounded-md border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 disabled:opacity-50"
                      onClick={() => markRead(notice.noticeId)}
                      disabled={busyNoticeId !== null}
                      type="button"
                    >
                      {busyNoticeId === notice.noticeId ? 'Marking...' : 'Mark read'}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </LoadingPanel>
    </section>
  )
}
