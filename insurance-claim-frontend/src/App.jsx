import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell.jsx'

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
        <Route path="claims" element={<PlaceholderPage title="Claims" />} />
        <Route path="investigations" element={<PlaceholderPage title="Investigations" />} />
        <Route path="approvals" element={<PlaceholderPage title="Approvals" />} />
        <Route path="notices" element={<PlaceholderPage title="Notices" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
