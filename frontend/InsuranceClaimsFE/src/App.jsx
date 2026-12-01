
import { useState } from 'react'

import Login from './pages/Login'
import Employees from './pages/Employees'
import Policyholders from './pages/Policyholders'
import Branches from './pages/Branches'
import Adjusters from './pages/Adjusters'
import PublicStatus from './pages/PublicStatus'

import { logout as logoutUser } from './services/api'

import './App.css'

function App() {

  // Restore the user's login information when the page is refreshed.
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('insuranceClaimsToken')

    if (!token) return null

    return {
      userId: localStorage.getItem('userId'),
      userName: localStorage.getItem('userName'),
      role: localStorage.getItem('role')
    }
  })

  // Controls which screen is currently displayed.
  const [activePage, setActivePage] = useState('Policyholders')

  // Controls whether the public status page is displayed.
  const [showPublicStatus, setShowPublicStatus] = useState(false)

  // Runs after a successful login.
  function handleLogin(userData) {
    setUser(userData)
    setActivePage('Policyholders')
    setShowPublicStatus(false)
  }

  // Logs out the current user.
  function handleLogout() {
    logoutUser()

    localStorage.removeItem('userId')
    localStorage.removeItem('userName')
    localStorage.removeItem('role')

    setUser(null)
    setActivePage('Policyholders')
    setShowPublicStatus(false)
  }

  // Displays the public claim status screen.
  if (showPublicStatus) {
    return (
      <div>
        <div className="public-navigation">
          <button
            onClick={() => setShowPublicStatus(false)}
          >
            Back
          </button>

          {!user && (
            <button
              onClick={() => setShowPublicStatus(false)}
            >
              Staff Login
            </button>
          )}
        </div>

        <PublicStatus />
      </div>
    )
  }

  // Users who are not logged in can only access the login screen.
  if (!user) {
    return (
      <Login
        onLogin={handleLogin}
        onPublicStatus={() => setShowPublicStatus(true)}
      />
    )
  }

  // List of screens available to signed-in staff.
  const navigationItems = [
    { name: 'Policyholders', icon: '👥' },
    { name: 'Branches', icon: '🏢' },
    { name: 'Adjusters', icon: '🧑‍💼' },
    { name: 'Employees', icon: '👤', adminOnly: true }
  ]

  // Only Administrators can access Employees.
  const visibleItems = navigationItems.filter(item =>
    !item.adminOnly || user.role === 'Administrator'
  )

  // Selects the screen requested by the user.
  function renderPage() {
    switch (activePage) {
      case 'Employees':
        return user.role === 'Administrator'
          ? <Employees />
          : <Policyholders />

      case 'Policyholders':
        return <Policyholders />

      case 'Branches':
        return <Branches />

      case 'Adjusters':
        return <Adjusters />

      default:
        return <Policyholders />
    }
  }

  return (
    <div className="application-layout">

      {/* Sidebar: navigation between the application screens. */}
      <aside className="app-sidebar">

        <div className="sidebar-brand">
          <div className="sidebar-logo">IC</div>

          <div>
            <h2>Insurance Claims</h2>
            <p>Tracking System</p>
          </div>
        </div>

        <p className="sidebar-heading">MAIN MENU</p>

        <nav className="sidebar-navigation">
          {visibleItems.map(item => (
            <button
              key={item.name}
              className={
                activePage === item.name
                  ? 'nav-item active'
                  : 'nav-item'
              }
              onClick={() => setActivePage(item.name)}
            >
              <span>{item.icon}</span>
              {item.name}
            </button>
          ))}

          <button
            className="nav-item"
            onClick={() => setShowPublicStatus(true)}
          >
            <span>🔎</span>
            Public Claim Status
          </button>
        </nav>

        {/* Shows the current user's account information. */}
        <div className="sidebar-user">
          <p>Logged in as</p>
          <strong>{user.userName}</strong>
          <span>{user.role}</span>

          <button
            className="logout-button"
            onClick={handleLogout}
          >
            Log Out
          </button>
        </div>

      </aside>

      {/* Main area: displays the selected screen. */}
      <main className="app-main">

        <header className="app-topbar">
          <div>
            <h1>{activePage}</h1>
            <p>Insurance Claims Management System</p>
          </div>
        </header>

        <section className="app-content">
          {renderPage()}
        </section>

      </main>

    </div>
  )
}

export default App
