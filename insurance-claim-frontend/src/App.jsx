
import { lazy, Suspense, useCallback, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import AppShell from './components/AppShell.jsx'

const Login = lazy(() => import('./pages/Login'))
const Employees = lazy(() => import('./pages/Employees'))
const Policyholders = lazy(() => import('./pages/Policyholders'))
const Branches = lazy(() => import('./pages/Branches'))
const Adjusters = lazy(() => import('./pages/Adjusters'))
const PublicStatus = lazy(() => import('./pages/PublicStatus'))
const ClaimDetailPage = lazy(() => import('./pages/ClaimDetailPage.jsx'))
const ClaimRegistrationPage = lazy(() => import('./pages/ClaimRegistrationPage.jsx'))
const ClaimsPage = lazy(() => import('./pages/ClaimsPage.jsx'))
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'))
const InvestigationPage = lazy(() => import('./pages/InvestigationPage.jsx'))
const NoticesPage = lazy(() => import('./pages/NoticesPage.jsx'))
const ApprovalPage = lazy(() => import('./pages/ApprovalPage.jsx'))
const PaymentsPage = lazy(() => import('./pages/PaymentsPage.jsx'))

function RolePage({ roles, children }) {
  const role = localStorage.getItem('role')
  if (roles.includes(role)) return children
  return (
    <section className="max-w-xl">
      <h1 className="text-2xl font-bold">This page is closed for your role.</h1>
      <p className="mt-2 text-sm text-slate-600">
        The menu lists the pages your role can open.
      </p>
    </section>
  )
}

const claimReaders = ['Administrator', 'Claims Manager', 'Claims Adjuster']
const claimWriters = ['Administrator', 'Claims Manager']

export default function App() {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('insuranceClaimsToken')

    if (!token || token === 'undefined' || token === 'null') {
      localStorage.removeItem('insuranceClaimsToken')
      return null
    }

    return {
      userName: localStorage.getItem('userName') || '',
      role: localStorage.getItem('role') || '',
    }
  })

  const [showPublicStatus, setShowPublicStatus] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const handleLogin = useCallback((data) => {
    localStorage.setItem('claimTrackLastActivity', String(Date.now()))
    setUser({
      userName: data.userName,
      role: data.role,
    })
    setSessionExpired(false)
  }, [])
  const handleSessionExpired = useCallback(() => {
    setUser(null)
    setSessionExpired(true)
  }, [])

  // Public claim lookup does not require login
  if (showPublicStatus) {
    return (
      <Suspense fallback={<p className="p-6 text-sm text-slate-500">Loading…</p>}>
        <PublicStatus />
      </Suspense>
    )
  }

  // Show login when the user is not authenticated
  if (!user) {
    return (
      <Suspense fallback={<p className="p-6 text-sm text-slate-500">Loading…</p>}>
      <>
        {sessionExpired && (
          <div
            className="fixed inset-x-4 top-4 z-50 mx-auto max-w-xl rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-lg"
            role="status"
          >
            Your session was locked after 5 minutes of inactivity. Sign in again to continue.
          </div>
        )}
        <Login
          onLogin={handleLogin}
          onPublicStatus={() => setShowPublicStatus(true)}
        />
      </>
      </Suspense>
    )
  }

  // Authenticated application routes
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-500">Loading…</p>}>
    <Routes>
      <Route element={<AppShell onSessionExpired={handleSessionExpired} />}>
        <Route index element={<DashboardPage />} />

        {/* Claims */}
        <Route path="claims/new" element={<RolePage roles={claimWriters}><ClaimRegistrationPage /></RolePage>} />
        <Route path="claims" element={<RolePage roles={claimReaders}><ClaimsPage /></RolePage>} />
        <Route path="claims/:claimId" element={<RolePage roles={claimReaders}><ClaimDetailPage /></RolePage>} />

        <Route path="investigations" element={<RolePage roles={['Claims Adjuster']}><InvestigationPage /></RolePage>} />
        <Route path="approvals" element={<RolePage roles={claimWriters}><ApprovalPage /></RolePage>} />
        <Route path="payments" element={<RolePage roles={['Administrator', 'Claims Manager', 'Finance Officer']}><PaymentsPage /></RolePage>} />
        <Route path="notices" element={<NoticesPage />} />

        <Route path="employees" element={<RolePage roles={['Administrator']}><Employees /></RolePage>} />
        <Route path="policyholders" element={<RolePage roles={claimWriters}><Policyholders /></RolePage>} />
        <Route path="branches" element={<Branches />} />
        <Route path="adjusters" element={<RolePage roles={['Administrator', 'Claims Manager', 'Branch Manager']}><Adjusters /></RolePage>} />

        {/* Unknown pages return to dashboard */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
