import { useState } from 'react'
import { Navigate, useLocation, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { errorMessage } from '../../lib/api'
import { Alert, Spinner } from '../../components/ui'
import ThemeToggle from '../../components/ThemeToggle'
import { LogoBadge } from '../../components/brand'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={location.state?.from ?? '/admin'} replace />

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email, password)
      navigate(location.state?.from ?? '/admin', { replace: true })
    } catch (err) {
      setError(errorMessage(err, 'Login gagal'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center px-4 py-10">
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-6 flex justify-center" aria-label="Oldvibescam, beranda">
          <LogoBadge className="h-36 drop-shadow-sm" />
        </Link>
        <form onSubmit={onSubmit} className="card space-y-4 p-6">
          <div>
            <h1 className="text-lg font-semibold">Masuk dashboard</h1>
            <p className="text-sm text-muted">Khusus owner & karyawan.</p>
          </div>
          {error && <Alert tone="error">{error}</Alert>}
          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              className="input"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              className="input"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn-dark w-full" disabled={submitting}>
            {submitting && <Spinner className="h-4 w-4" />} Masuk
          </button>
        </form>
      </div>
    </main>
  )
}
