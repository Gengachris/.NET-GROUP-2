import { useState } from 'react'
import {
  confirmAuthenticator,
  login as loginUser,
} from '../services/api'
import './Login.css'

function Login({ onLogin, onPublicStatus }) {
  const [showPassword, setShowPassword] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState('credentials')
  const [setup, setSetup] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function finishLogin(data) {
    if (!data.token) {
      throw new Error('Sign-in did not complete. Please try again.')
    }

    localStorage.setItem('userId', data.userId)
    localStorage.setItem('userName', data.userName)
    localStorage.setItem('role', data.role)
    onLogin(data)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (step === 'credentials') {
        if (!username.trim()) {
          setError('Please enter your username.')
          return
        }
        if (!password) {
          setError('Please enter your password.')
          return
        }

        const data = await loginUser(username.trim(), password)
        if (data.authenticatorSetup) {
          setSetup(data)
          setCode('')
          setStep('setup')
          return
        }

        finishLogin(data)
        return
      }

      if (!/^\d{6}$/.test(code)) {
        setError('Enter the 6-digit code from your authenticator app.')
        return
      }

      const data = step === 'setup'
        ? await confirmAuthenticator(username.trim(), password, code)
        : await loginUser(username.trim(), password, code)

      finishLogin(data)
    } catch (requestError) {
      if (requestError.data?.codeRequired) {
        setStep('verify')
        setCode('')
        setError('')
      } else {
        setError(requestError.message)
      }
    } finally {
      setLoading(false)
    }
  }

  function useDifferentAccount() {
    setStep('credentials')
    setSetup(null)
    setCode('')
    setPassword('')
    setError('')
  }

  const isAuthenticatorStep = step !== 'credentials'

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="brand-logo">
          <span>IC</span>
        </div>

        <p className="brand-name">INSURANCE CLAIMS SYSTEM</p>
        <h1>Insurance Claims</h1>
        <p className="login-subtitle">Tracking System</p>
        <h2>{step === 'setup' ? 'Set up secure sign-in' : step === 'verify' ? 'Authenticator verification' : 'Staff Login'}</h2>

        {step === 'setup' && setup && (
          <div className="authenticator-setup" role="status">
            <p>
              Add this account to an authenticator app, then enter its current 6-digit code below.
              Choose time-based code (TOTP) if asked.
            </p>
            <p className="authenticator-account">
              Account: <strong>{setup.userName}</strong>
            </p>
            <label className="authenticator-secret-label" htmlFor="authenticator-secret">
              Setup key
            </label>
            <code className="authenticator-secret" id="authenticator-secret">
              {setup.secret}
            </code>
            {setup.otpauthUri && (
              <details className="authenticator-uri">
                <summary>Manual setup details</summary>
                <code>{setup.otpauthUri}</code>
              </details>
            )}
            <p className="authenticator-warning">
              Keep this setup key private. It is only needed to add the account to your authenticator app.
            </p>
          </div>
        )}

        {step === 'verify' && (
          <p className="authenticator-instructions">
            Enter the current 6-digit code from your authenticator app to continue.
          </p>
        )}

        <form onSubmit={handleSubmit}>
          {step === 'credentials' ? (
            <>
              <div className="form-group">
                <label htmlFor="login-username">Username</label>
                <input
                  autoComplete="username"
                  id="login-username"
                  onChange={(event) => {
                    setUsername(event.target.value)
                    setError('')
                  }}
                  placeholder="Enter your username"
                  required
                  type="text"
                  value={username}
                />
              </div>

              <div className="form-group">
                <label htmlFor="login-password">Password</label>
                <div className="password-wrapper">
                  <input
                    autoComplete="current-password"
                    id="login-password"
                    onChange={(event) => {
                      setPassword(event.target.value)
                      setError('')
                    }}
                    placeholder="Enter your password"
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                  />
                  <button
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="password-toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    type="button"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="form-group">
              <label htmlFor="authenticator-code">Authenticator code</label>
              <input
                autoComplete="one-time-code"
                autoFocus
                id="authenticator-code"
                inputMode="numeric"
                maxLength={6}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                  setError('')
                }}
                pattern="[0-9]{6}"
                placeholder="000000"
                required
                type="text"
                value={code}
              />
            </div>
          )}

          {error && <p className="error-message" role="alert">{error}</p>}

          <button className="login-button" disabled={loading} type="submit">
            {loading
              ? 'Please wait…'
              : step === 'setup'
                ? 'Verify and finish setup'
                : step === 'verify'
                  ? 'Verify and sign in'
                  : 'Sign In'}
          </button>
        </form>

        {isAuthenticatorStep ? (
          <button
            className="public-status-link"
            disabled={loading}
            onClick={useDifferentAccount}
            type="button"
          >
            Use a different account
          </button>
        ) : (
          <button
            className="public-status-link"
            onClick={onPublicStatus}
            type="button"
          >
            Check Claim Status
          </button>
        )}

        <p className="login-footer">Authorized Staff Only</p>
      </div>
    </div>
  )
}

export default Login
