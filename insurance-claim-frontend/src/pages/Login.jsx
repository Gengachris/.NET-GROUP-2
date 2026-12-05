
import { login as loginUser } from '../services/api'
import { useState } from 'react'
import './Login.css'

function Login({ onLogin, onPublicStatus }) {
  // Controls whether the password is visible.
  const [showPassword, setShowPassword] = useState(false)

  // Stores the values entered by the user.
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  // Controls the loading state and error messages.
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Handles staff login.
  async function handleSubmit(event) {
    event.preventDefault()

    if (username.trim() === '') {
      setError('Please enter your username.')
      return
    }

    if (password.trim() === '') {
      setError('Please enter your password.')
      return
    }

    setError('')
    setLoading(true)

    try {
      // Sends the login details to the backend.
      const data = await loginUser(username, password)

      // Saves the logged-in user's information.
      localStorage.setItem('userId', data.userId)
      localStorage.setItem('userName', data.userName)
      localStorage.setItem('role', data.role)

      // Tells App.jsx that login was successful.
      onLogin(data)

    } catch (error) {
      // Displays the error returned by the backend.
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-container">
      <div className="login-card">

        <div className="brand-logo">
          <span>IC</span>
        </div>

        <p className="brand-name">INSURANCE CLAIMS SYSTEM</p>

        <h1>Insurance Claims</h1>

        <p className="login-subtitle">
          Tracking System
        </p>

        <h2>Staff Login</h2>

        <form onSubmit={handleSubmit}>

          <div className="form-group">
            <label>Username</label>

            <input
              type="text"
              placeholder="Enter your username"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value)
                setError('')
              }}
            />
          </div>

          <div className="form-group">
            <label>Password</label>

            <div className="password-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setError('')
                }}
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {error && (
            <p className="error-message">{error}</p>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

        </form>

        {/* Public users can check claim status without logging in. */}
        <button
          type="button"
          className="public-status-link"
          onClick={onPublicStatus}
        >
          Check Claim Status
        </button>

        <p className="login-footer">
          Authorized Staff Only
        </p>

      </div>
    </div>
  )
}

export default Login
