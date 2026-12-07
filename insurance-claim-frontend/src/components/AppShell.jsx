
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getUnreadNoticeCount, logout } from '../service/api'

const IDLE_TIMEOUT_MS = 5 * 60 * 1000
const MIN_ZOOM = 80
const MAX_ZOOM = 140
const ZOOM_STEP = 10
const navigation = [
  { label: 'Dashboard', to: '/', roles: ['Administrator', 'Claims Manager', 'Claims Adjuster', 'Branch Manager', 'Finance Officer'] },
  { label: 'Claims', to: '/claims', roles: ['Administrator', 'Claims Manager', 'Claims Adjuster'] },
  { label: 'Investigations', to: '/investigations', roles: ['Claims Adjuster'] },
  { label: 'Approvals', to: '/approvals', roles: ['Administrator', 'Claims Manager'] },
  { label: 'Payments', to: '/payments', roles: ['Administrator', 'Claims Manager', 'Finance Officer'] },
  { label: 'Employees', to: '/employees', roles: ['Administrator'] },
  { label: 'Policyholders', to: '/policyholders', roles: ['Administrator', 'Claims Manager'] },
  { label: 'Branches', to: '/branches', roles: ['Administrator', 'Claims Manager', 'Claims Adjuster', 'Branch Manager', 'Finance Officer'] },
  { label: 'Adjusters', to: '/adjusters', roles: ['Administrator', 'Claims Manager', 'Branch Manager'] },
]

function NavigationLinks({ className, id, onNavigate, collapsed = false }) {
  const role = localStorage.getItem('role')
  const visibleNavigation = navigation.filter((item) => item.roles.includes(role))

  return (
    <nav className={className} aria-label="Main navigation" id={id}>
      {visibleNavigation.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          onClick={onNavigate}
          aria-label={collapsed ? item.label : undefined}
          title={collapsed ? item.label : undefined}
          className={({ isActive }) =>
            `rounded-lg ${collapsed ? 'px-2 py-3 text-center' : 'px-3 py-3'} text-sm ${
              isActive
                ? 'bg-[#243860] text-white'
                : 'text-slate-300 hover:bg-[#243860] hover:text-white'
            }`
          }
        >
          {collapsed ? item.label.charAt(0) : item.label}
        </NavLink>
      ))}
    </nav>
  )
}

export default function AppShell({ onSessionExpired }) {
  const [unread, setUnread] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('claimTrackSidebarCollapsed') === 'true'
  )
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem('claimTrackTheme') === 'dark'
  )
  const [zoom, setZoom] = useState(() => {
    const savedZoom = Number(localStorage.getItem('claimTrackZoom'))
    return savedZoom >= MIN_ZOOM && savedZoom <= MAX_ZOOM ? savedZoom : 100
  })
  const location = useLocation()
  const navigate = useNavigate()
  const scrollerRef = useRef(null)
  const scrollMemory = useRef(new Map())
  const showBack = location.pathname !== '/' || location.key !== 'default'

  function goBack() {
    if (location.key !== 'default') {
      navigate(-1)
      return
    }

    if (location.pathname.startsWith('/claims/')) {
      navigate('/claims')
      return
    }

    navigate('/')
  }

  useLayoutEffect(() => {
    const node = scrollerRef.current
    if (!node) return undefined
    const key = `${location.pathname}${location.search}`
    node.scrollTop = scrollMemory.current.get(key) || 0
    return () => {
      scrollMemory.current.set(key, node.scrollTop)
    }
  }, [location.pathname, location.search])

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

  useEffect(() => {
    const savedActivity = Number(localStorage.getItem('claimTrackLastActivity'))
    let lastActivity = savedActivity > 0 ? savedActivity : Date.now()
    let idleTimer

    function checkIdle() {
      window.clearTimeout(idleTimer)
      const remaining = IDLE_TIMEOUT_MS - (Date.now() - lastActivity)
      if (remaining > 0) {
        idleTimer = window.setTimeout(checkIdle, remaining)
        return
      }

      logout()
      onSessionExpired()
    }

    function recordActivity() {
      const now = Date.now()
      if (now - lastActivity < 1000) return
      lastActivity = now
      localStorage.setItem('claimTrackLastActivity', String(now))
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(checkIdle, IDLE_TIMEOUT_MS)
    }

    const activityEvents = ['pointerdown', 'pointermove', 'keydown', 'touchstart']
    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, recordActivity, { passive: true })
    })
    window.addEventListener('scroll', recordActivity, { passive: true, capture: true })
    document.addEventListener('visibilitychange', checkIdle)
    checkIdle()

    return () => {
      window.clearTimeout(idleTimer)
      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, recordActivity)
      })
      window.removeEventListener('scroll', recordActivity, { capture: true })
      document.removeEventListener('visibilitychange', checkIdle)
    }
  }, [onSessionExpired])

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    localStorage.setItem('claimTrackTheme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  useEffect(() => {
    document.documentElement.style.zoom = `${zoom}%`
    localStorage.setItem('claimTrackZoom', String(zoom))
  }, [zoom])

  useEffect(() => {
    localStorage.setItem('claimTrackSidebarCollapsed', String(sidebarCollapsed))
  }, [sidebarCollapsed])

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-800">
      <aside
        className={`hidden h-screen shrink-0 flex-col overflow-y-auto bg-[#122143] text-slate-200 transition-[width] duration-200 md:flex ${
          sidebarCollapsed ? 'w-20 p-3' : 'w-64 p-5'
        }`}
      >
        <div className={`flex items-center pb-8 ${sidebarCollapsed ? 'flex-col gap-3' : 'justify-between gap-2 px-3'}`}>
          <div className={`flex items-center gap-2 text-xl font-bold text-white ${sidebarCollapsed ? 'flex-col' : ''}`}>
            <span className="flex size-9 items-center justify-center rounded-lg bg-blue-500">IC</span>
            {!sidebarCollapsed && <span>ClaimTrack</span>}
          </div>
          <button
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
            className="rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-200 hover:bg-[#243860]"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            type="button"
          >
            {sidebarCollapsed ? '»' : '«'}
          </button>
        </div>

        <NavigationLinks
          className="grid gap-1"
          collapsed={sidebarCollapsed}
        />
        <button
          className={`mt-auto rounded-lg border border-slate-600 py-2 text-sm text-slate-200 hover:bg-[#243860] ${
            sidebarCollapsed ? 'px-2' : 'px-3'
          }`}
          onClick={() => {
            logout()
            window.location.assign('/')
          }}
          type="button"
        >
          {sidebarCollapsed ? 'Out' : 'Sign out'}
        </button>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5 sm:py-4 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              className="rounded-md border border-slate-200 px-3 py-2 text-sm md:hidden"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? 'Close menu' : 'Menu'}
            </button>
            {showBack && (
              <button
                aria-label="Back to the previous screen"
                className="rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                onClick={goBack}
                type="button"
              >
                ← Back
              </button>
            )}
            <p className="text-sm font-semibold">Insurance office</p>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <div className="flex items-center rounded-md border border-slate-200" aria-label="Page zoom">
              <button
                aria-label="Zoom out"
                className="rounded-l-md px-2 py-2 text-sm hover:bg-slate-100 disabled:opacity-50"
                disabled={zoom <= MIN_ZOOM}
                onClick={() => setZoom((current) => Math.max(MIN_ZOOM, current - ZOOM_STEP))}
                type="button"
              >
                −
              </button>
              <span aria-live="polite" className="min-w-10 text-center text-xs tabular-nums">
                {zoom}%
              </span>
              <button
                aria-label="Zoom in"
                className="rounded-r-md px-2 py-2 text-sm hover:bg-slate-100 disabled:opacity-50"
                disabled={zoom >= MAX_ZOOM}
                onClick={() => setZoom((current) => Math.min(MAX_ZOOM, current + ZOOM_STEP))}
                type="button"
              >
                +
              </button>
            </div>
            <button
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={darkMode}
              className="rounded-md border border-slate-200 px-2 py-2 text-xs font-medium hover:bg-slate-100 sm:px-3"
              onClick={() => setDarkMode((enabled) => !enabled)}
              type="button"
            >
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <NavLink
              to="/notices"
              className="relative rounded-md px-2 py-2 text-sm text-slate-500 sm:px-3"
              aria-label={`${unread} unread notices`}
            >
              Notices
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-rose-500 text-[10px] text-white">
                  {unread}
                </span>
              )}
            </NavLink>
          </div>
        </header>

        {menuOpen && (
          <NavigationLinks
            className="grid shrink-0 gap-1 border-b border-slate-200 bg-[#122143] p-4 md:hidden"
            id="mobile-navigation"
            onNavigate={() => setMenuOpen(false)}
          />
        )}

        <div className="min-h-0 flex-1 overflow-y-auto" ref={scrollerRef}>
          <div className="mx-auto max-w-[1440px] p-5 lg:p-8">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}
