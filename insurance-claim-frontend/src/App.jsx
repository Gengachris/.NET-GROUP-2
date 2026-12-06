
import { useCallback, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import AppShell from './components/AppShell.jsx'

// Existing pages from your branch
import Login from './pages/Login'
import Employees from './pages/Employees'
import Policyholders from './pages/Policyholders'
import Branches from './pages/Branches'
import Adjusters from './pages/Adjusters'
import PublicStatus from './pages/PublicStatus'

// Existing pages from dev
import ClaimDetailPage from './pages/ClaimDetailPage.jsx'
import ClaimRegistrationPage from './pages/ClaimRegistrationPage.jsx'
import ClaimsPage from './pages/ClaimsPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import InvestigationPage from './pages/InvestigationPage.jsx'
import NoticesPage from './pages/NoticesPage.jsx'
import ApprovalPage from './pages/ApprovalPage.jsx'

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
    return <PublicStatus />
  }

  // Show login when the user is not authenticated
  if (!user) {
    return (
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
    )
  }

  const isAdministrator = user.role === 'Administrator'

  // Authenticated application routes
  return (
    <Routes>
      <Route element={<AppShell onSessionExpired={handleSessionExpired} role={user.role} />}>
        <Route index element={<DashboardPage />} />

        {/* Claims */}
        <Route path="claims/new" element={<ClaimRegistrationPage />} />
        <Route path="claims" element={<ClaimsPage />} />
        <Route path="claims/:claimId" element={<ClaimDetailPage />} />

        {/* Other existing modules from dev */}
        <Route path="investigations" element={<InvestigationPage />} />
        <Route path="approvals" element={<ApprovalPage />} />
        <Route path="notices" element={<NoticesPage />} />

        {/* Your six integrated screens */}
        <Route
          path="employees"
          element={isAdministrator ? <Employees /> : <Navigate to="/" replace />}
        />
        <Route path="policyholders" element={<Policyholders />} />
        <Route
          path="branches"
          element={isAdministrator ? <Branches /> : <Navigate to="/" replace />}
        />
        <Route path="adjusters" element={<Adjusters />} />

        {/* Unknown pages return to dashboard */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
