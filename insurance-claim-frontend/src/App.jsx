import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell.jsx'
import ClaimDetailPage from './pages/ClaimDetailPage.jsx'
import ClaimRegistrationPage from './pages/ClaimRegistrationPage.jsx'
import ClaimsPage from './pages/ClaimsPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import InvestigationPage from './pages/InvestigationPage.jsx'
import NoticesPage from './pages/NoticesPage.jsx'
import ApprovalPage from './pages/ApprovalPage.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="claims/new" element={<ClaimRegistrationPage />} />
        <Route path="claims" element={<ClaimsPage />} />
        <Route path="claims/:claimId" element={<ClaimDetailPage />} />
        <Route path="investigations" element={<InvestigationPage />} />
        <Route path="approvals" element={<ApprovalPage />} />
        <Route path="notices" element={<NoticesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
