import { useMemo, useState } from 'react'
import Login from './pages/Login'
import Employees from './pages/Employees'
import Policyholders from './pages/Policyholders'
import Branches from './pages/Branches'
import Adjusters from './pages/Adjusters'
import PublicStatus from './pages/PublicStatus'
import { logout } from './service/api'

const claims = [
  {
    number: 'CLM-2026-0142',
    policyNumber: 'POL-1001',
    policyholder: 'Aline Mukamana',
    incidentDate: '18 Feb 2026',
    amount: 200000,
    status: 'Pending Approval',
    owner: 'Assigned to you',
  },
  {
    number: 'CLM-2026-0138',
    policyNumber: 'POL-1047',
    policyholder: 'Jean Niyonzima',
    incidentDate: '11 Feb 2026',
    amount: 85000,
    status: 'Under Investigation',
    owner: 'Assigned to you',
  },
  {
    number: 'CLM-2026-0129',
    policyNumber: 'POL-1024',
    policyholder: 'Clarisse Uwase',
    incidentDate: '02 Feb 2026',
    amount: 45000,
    status: 'Pending Documents',
    owner: 'Waiting on customer',
  },
  {
    number: 'CLM-2026-0117',
    policyNumber: 'POL-1013',
    policyholder: 'Emmanuel Habimana',
    incidentDate: '24 Jan 2026',
    amount: 120000,
    status: 'Approved',
    owner: 'Ready for payment',
  },
]

const navigation = ['Dashboard', 'Claims', 'Investigations', 'Approvals', 'Payments']

function formatAmount(amount) {
  return new Intl.NumberFormat('en-RW', {
    style: 'currency',
    currency: 'RWF',
    maximumFractionDigits: 0,
  }).format(amount)
}

function App() {
  const [activePage, setActivePage] = useState('Claims')
  const [user, setUser] = useState(() => {
  const token = localStorage.getItem('insuranceClaimsToken')

  if (!token) return null

  return {
    userName: localStorage.getItem('userName') || '',
    role: localStorage.getItem('role') || '',
  }
})

const [showPublicStatus, setShowPublicStatus] = useState(false)
const navigation = [
  'Dashboard',
  'Claims',
  'Investigations',
  'Approvals',
  'Payments',
  'Policyholders',
  'Branches',
  'Adjusters',
  ...(user?.role?.toLowerCase() === 'administrator' ? ['Employees'] : []),
]
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')

  const filteredClaims = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return claims.filter((claim) => {
      const matchesStatus = statusFilter === 'All statuses' || claim.status === statusFilter
      const matchesQuery = !normalizedQuery
        || [claim.number, claim.policyNumber, claim.policyholder]
          .some((value) => value.toLowerCase().includes(normalizedQuery))
      return matchesStatus && matchesQuery
    })
  }, [query, statusFilter])

  if (showPublicStatus) {
  return <PublicStatus />
}

if (!user) {
  return (
    <Login
      onLogin={(data) => {
        setUser({
          userName: data.userName,
          role: data.role,
        })
        setActivePage('Dashboard')
      }}
      onPublicStatus={() => setShowPublicStatus(true)}
    />
  )
}

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-800">
      <aside className="hidden w-64 shrink-0 flex-col bg-[#122143] p-5 text-slate-200 sm:flex">
        <div className="flex items-center gap-2 px-3 pb-12 text-xl font-bold text-white">
          <span className="flex size-9 items-center justify-center rounded-lg bg-blue-500">IC</span>
          <span>ClaimTrack</span>
        </div>
        <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Workspace</p>
        <nav className="grid gap-1" aria-label="Main navigation">
          {navigation.map((item) => (
            <button
              className={`rounded-lg p-3 text-left ${activePage === item ? 'bg-[#243860] text-white' : 'text-slate-300 hover:bg-[#243860] hover:text-white'}`}
              key={item}
              onClick={() => setActivePage(item)}
              type="button"
            >
              <span className="mr-3 inline-block w-5 text-center text-lg" aria-hidden="true">{item === 'Dashboard' ? '⌂' : '•'}</span>
              {item}
            </button>
          ))}
        </nav>
        <div className="mt-auto border-t border-[#2c3d61] px-3 pt-5">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Signed in as</p>
          <strong>Chris Gengachris</strong>
          <span className="mt-1 block text-sm text-slate-400">
  Insurance Claims
</span>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5 lg:px-11">
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Insurance office</p>
            <h1 className="text-[22px] font-bold">{activePage}</h1>
          </div>
          <div className="flex items-center gap-5">
            <button className="relative border-0 bg-transparent text-2xl text-slate-500" type="button" aria-label="View notices">♢<span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] text-white">3</span></button>
            <div className="flex size-9 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700" aria-label="Chris Gengachris">CG</div>
          </div>
        </header>

        {activePage === 'Employees' ? (
  <Employees />
) : activePage === 'Policyholders' ? (
  <Policyholders />
) : activePage === 'Branches' ? (
  <Branches />
) : activePage === 'Adjusters' ? (
  <Adjusters />
) : (

        <section className="mx-auto max-w-[1440px] p-6 lg:p-11">
          <div className="mb-7 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Tuesday, 24 February 2026</p>
              <h2 className="mb-1 text-xl font-bold">Good morning, Chris</h2>
              <p className="text-sm text-slate-500">Here is what needs your attention today.</p>
            </div>
            <button className="rounded-md border border-blue-600 bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700" type="button">+ Register claim</button>
          </div>

          <div className="mb-7 grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Claim summary">
            {[['◷', '24', 'Open claims', 'bg-blue-100 text-blue-600'], ['!', '7', 'Need review', 'bg-amber-100 text-amber-600'], ['✓', '5', 'Ready for payment', 'bg-emerald-100 text-emerald-600'], ['↗', 'RWF 4.2M', 'Approved this month', 'bg-violet-100 text-violet-600']].map(([icon, value, label, color]) => <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:p-5" key={label}><span className={`flex size-10 shrink-0 items-center justify-center rounded-lg text-xl ${color}`}>{icon}</span><div><strong className="block text-lg">{value}</strong><span className="mt-1 block text-xs text-slate-500">{label}</span></div></div>)}
          </div>

          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between p-6">
              <div><h2 className="mb-1 text-xl font-bold">Recent claims</h2><p className="text-sm text-slate-500">Claims assigned to your branch and role</p></div>
              <button className="hidden border-0 bg-transparent text-sm font-semibold text-blue-600 sm:block" type="button">View all claims →</button>
            </div>
            <div className="flex flex-col gap-3 border-y border-slate-200 p-4 sm:flex-row sm:items-center">
              <label className="flex max-w-none flex-1 items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-slate-400 sm:max-w-sm"><span aria-hidden="true">⌕</span><input className="min-w-0 flex-1 border-0 outline-0" aria-label="Search claims" onChange={(event) => setQuery(event.target.value)} placeholder="Search claim, policy or name" value={query} /></label>
              <select className="rounded-md border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-600" aria-label="Filter by status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                <option>All statuses</option>
                {[...new Set(claims.map((claim) => claim.status))].map((status) => <option key={status}>{status}</option>)}
              </select>
              <button className="rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600" type="button">Export CSV</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse"><thead><tr className="text-left text-[11px] uppercase tracking-wide text-slate-400"><th className="px-6 py-4">Claim</th><th className="px-6 py-4">Policyholder</th><th className="px-6 py-4">Incident date</th><th className="px-6 py-4">Claimed amount</th><th className="px-6 py-4">Status</th><th className="px-6 py-4">Next step</th></tr></thead>
                <tbody>{filteredClaims.map((claim) => <tr className="border-t border-slate-200 text-sm text-slate-600" key={claim.number}><td className="px-6 py-4"><strong className="block text-blue-600">{claim.number}</strong><span className="mt-1 block text-xs text-slate-400">{claim.policyNumber}</span></td><td className="px-6 py-4">{claim.policyholder}</td><td className="px-6 py-4">{claim.incidentDate}</td><td className="px-6 py-4">{formatAmount(claim.amount)}</td><td className="px-6 py-4"><span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${claim.status === 'Approved' ? 'bg-emerald-100 text-emerald-700' : claim.status === 'Pending Approval' ? 'bg-amber-100 text-amber-700' : claim.status === 'Pending Documents' ? 'bg-violet-100 text-violet-700' : 'bg-blue-100 text-blue-700'}`}>{claim.status}</span></td><td className="px-6 py-4 text-slate-500">{claim.owner}</td></tr>)}</tbody>
              </table>
              {!filteredClaims.length && <p className="p-9 text-center text-sm text-slate-500">No claims match the current filters.</p>}
            </div>
          </section>
        </section>
)}
      </main>
    </div>
  )
}

export default App
