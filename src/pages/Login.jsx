import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Lock, User } from 'lucide-react'
import ErrorNotice from '@/components/ErrorNotice'
import CompanyFooter from '@/components/CompanyFooter'
import CompanyLogo from '@/components/CompanyLogo'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const location = useLocation()
  const { login, loading, sessionReady, isAuthenticated } = useAuth()

  if (isAuthenticated()) {
    return <Navigate to="/" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Please enter both email and password')
      return
    }

    const result = await login(email.trim(), password)
    if (!result.success) {
      setError(result.error || 'Login failed')
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center bg-[#F6F4F2] px-4">
      <div className="my-auto w-full max-w-md py-8">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="text-center mb-8">
            <CompanyLogo className="mb-3 justify-center" />
            <h1 className="text-3xl font-bold tracking-tight text-[#302724]">POS VAT System</h1>
            <div className="mx-auto mt-3 h-1 w-12 rounded-full bg-[#9B2635]" />
            <p className="mt-2 text-sm text-gray-600">Sign in to your account</p>
          </div>

          <div className="mb-6">
            {location.state?.sessionExpired && (
              <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
                Your session expired. Please sign in again to continue.
              </p>
            )}
            <ErrorNotice message={error} />
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm focus:border-[#9B2635] focus:ring-2 focus:ring-[#9B2635]"
                  placeholder="Enter your email"
                  autoComplete="email"
                  required
                  aria-invalid={Boolean(error)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm focus:border-[#9B2635] focus:ring-2 focus:ring-[#9B2635]"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  aria-invalid={Boolean(error)}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !sessionReady}
              className="flex w-full justify-center rounded-lg border border-transparent bg-[#9B2635] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#7D1E2A] focus:outline-none focus:ring-2 focus:ring-[#9B2635] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {!sessionReady ? 'Checking session...' : loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

        </div>

      </div>
      <CompanyFooter className="w-full max-w-6xl border-t-0 bg-transparent px-2" />
    </div>
  )
}
