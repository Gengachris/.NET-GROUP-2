
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { getUnreadNoticeCount, logout } from '../service/api'

// ======================================================
// MAIN NAVIGATION
// Chris's original Dashboard, Claims, Investigations,
// and Approvals links are preserved.
// Added the four management pages from our module.
// ======================================================

const navigation = [
  { label: 'Dashboard', to: '/' },

  // Chris's existing pages
  { label: 'Claims', to: '/claims' },
  { label: 'Investigations', to: '/investigations' },
  { label: 'Approvals', to: '/approvals' },

  // Management pages added by our team
  { label: 'Employees', to: '/employees' },
  { label: 'Policyholders', to: '/policyholders' },
  { label: 'Branches', to: '/branches' },
  { label: 'Adjusters', to: '/adjusters' },
]

// ======================================================
// NAVIGATION LINKS
// Displays the same navigation in the desktop sidebar
// and the mobile menu.
// ======================================================

function NavigationLinks({ className, id, onNavigate }) {
  return (
    <nav className={className} aria-label="Main navigation" id={id}>
      {navigation.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            `rounded-lg px-3 py-3 text-sm ${
              isActive
                ? 'bg-[#243860] text-white'
                : 'text-slate-300 hover:bg-[#243860] hover:text-white'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}

// ======================================================
// APP SHELL
// Provides the shared application layout.
// Chris's original layout and functionality are preserved.
// ======================================================

export default function AppShell() {
  const [unread, setUnread] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  // Load the number of unread notices.
  useEffect(() => {
    let active = true

    async function refreshUnread() {
      try {
        const count = await getUnreadNoticeCount()
        if (active) setUnread(count.unread)
      } catch {
        if (active) setUnread(0)
      }
    }

    void refreshUnread()

    window.addEventListener('notices-updated', refreshUnread)

    return () => {
      active = false
      window.removeEventListener('notices-updated', refreshUnread)
    }
  }, [location.pathname])

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-800">

      {/* Desktop sidebar - original Chris layout */}
      <aside className="hidden w-64 shrink-0 flex-col bg-[#122143] p-5 text-slate-200 md:flex">

        {/* Application logo and name */}
        <div className="flex items-center gap-2 px-3 pb-10 text-xl font-bold text-white">
          <span className="flex size-9 items-center justify-center rounded-lg bg-blue-500">
            IC
          </span>
          ClaimTrack
        </div>

        {/* Shared navigation */}
        <NavigationLinks className="grid gap-1" />

        {/* Original sign-out functionality */}
        <button
          className="mt-auto rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200"
          onClick={() => {
            logout()
            window.location.assign('/')
          }}
          type="button"
        >
          Sign out
        </button>
      </aside>

      {/* Main application area */}
      <main className="min-w-0 flex-1">

        {/* Original top header */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 lg:px-8">

          {/* Mobile menu button */}
          <button
            className="rounded-md border border-slate-200 px-3 py-2 md:hidden"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Close menu' : 'Menu'}
          </button>

          <p className="text-sm font-semibold">Insurance office</p>

          {/* Original notices link and unread counter */}
          <NavLink
            to="/notices"
            className="relative rounded-md px-3 py-2 text-slate-500"
            aria-label={`${unread} unread notices`}
          >
            Notices
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-rose-500 text-[10px] text-white">
                {unread}
              </span>
            )}
          </NavLink>
        </header>

        {/* Mobile navigation */}
        {menuOpen && (
          <NavigationLinks
            className="grid gap-1 border-b border-slate-200 bg-[#122143] p-4 md:hidden"
            id="mobile-navigation"
            onNavigate={() => setMenuOpen(false)}
          />
        )}

        {/* Page content */}
        <div className="mx-auto max-w-[1440px] p-5 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
