import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell.jsx'
import ClaimDetailPage from './pages/ClaimDetailPage.jsx'
import ClaimsPage from './pages/ClaimsPage.jsx'
import InvestigationPage from './pages/InvestigationPage.jsx'
import NoticesPage from './pages/NoticesPage.jsx'
import ApprovalPage from './pages/ApprovalPage.jsx'

function PlaceholderPage({ title }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-slate-800">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">
        This screen will be implemented in its dedicated task.
      </p>
    </section>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<PlaceholderPage title="Dashboard" />} />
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
