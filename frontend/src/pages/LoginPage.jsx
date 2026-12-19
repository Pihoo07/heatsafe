
import { useState } from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
  Info,
  ShieldAlert,
} from 'lucide-react'

import AuthLayout from '../components/auth/AuthLayout.jsx'
import useAuth from '../hooks/useAuth.js'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()

  const {
    isAuthenticated,
    isInitializing,
    isLoading,
    isMockMode,
    isConfigured,
    error: authError,
    signIn,
    clearError,
  } = useAuth()

  const [email, setEmail] = useState(
    location.state?.email || ''
  )

  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState('')

  const [requiresVerification, setRequiresVerification] =
    useState(false)

  const requestedPath = location.state?.from

  const redirectPath =
    typeof requestedPath === 'string' &&
    (
      requestedPath === '/audit' ||
      requestedPath.startsWith('/audit/')
    )
      ? requestedPath
      : '/audit'

  const verificationSuccess =
    location.state?.verified === true

  /*
   * Display session expiration messages from
   * the centralized authentication provider.
   */
  const sessionExpired =
    !isMockMode &&
    isConfigured &&
    !isAuthenticated &&
    !isInitializing &&
    !isLoading &&
    !formError &&
    typeof authError === 'string' &&
    (
      authError.startsWith(
        'Your session has expired.'
      ) ||
      authError.startsWith(
        'Your session is no longer authorized.'
      )
    )

  function handleInputChange(setter, value) {
    setter(value)
    setFormError('')
    setRequiresVerification(false)
    clearError()
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (isLoading || isInitializing) {
      return
    }

    setFormError('')
    setRequiresVerification(false)
    clearError()

    const normalizedEmail = email.trim()

    if (!normalizedEmail || !password) {
      setFormError(
        'Please enter your email address and password.'
      )
      return
    }

    if (isMockMode || !isConfigured) {
      setFormError(
        'Live authentication is currently unavailable.'
      )
      return
    }

    const result = await signIn(
      normalizedEmail,
      password
    )

    if (result.success) {
      navigate(redirectPath, { replace: true })
      return
    }

    if (result.code === 'UserNotConfirmedException') {
      setRequiresVerification(true)

      setFormError(
        'Please verify your email address before signing in.'
      )
      return
    }

    setFormError(
      result.message ||
      'Unable to sign in. Please try again.'
    )
  }

  if (!isInitializing && isAuthenticated) {
    return <Navigate to={redirectPath} replace />
  }

  const formDisabled =
    isInitializing ||
    isLoading ||
    isMockMode ||
    !isConfigured

  const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 disabled:cursor-not-allowed disabled:bg-slate-100'

  return (
    <AuthLayout
      title="Welcome back"
      description="Sign in to your HeatSafe account to continue your home safety assessment."
      footer={
        <p>
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            state={{ from: redirectPath }}
            className="font-semibold text-orange-600 transition hover:text-orange-700"
          >
            Create an account
          </Link>
        </p>
      }
    >

      {/* Mock mode notice */}
      {isMockMode && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

            <div>
              <p className="text-sm font-semibold text-amber-900">
                Demonstration mode
              </p>

              <p className="mt-1 text-sm leading-relaxed text-amber-800">
                Live authentication is disabled in
                demonstration mode. You can explore the
                sample audit workflow without signing in.
              </p>

              <Link
                to="/audit"
                className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-amber-900 hover:underline"
              >
                Continue to demo audit
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Missing configuration */}
      {!isMockMode && !isConfigured && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />

          <p className="text-sm leading-relaxed text-red-800">
            Authentication is temporarily unavailable.
            Please try again later.
          </p>
        </div>
      )}

      {/* Session expiration notice */}
      {sessionExpired && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

            <div>
              <p className="text-sm font-semibold text-amber-900">
                Session expired
              </p>

              <p className="mt-1 text-sm leading-relaxed text-amber-800">
                {authError}
              </p>

              <p className="mt-2 text-xs leading-relaxed text-amber-700">
                For your privacy, the previous local
                audit session has been cleared.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Successful email verification */}
      {verificationSuccess &&
        !isMockMode &&
        !sessionExpired && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            Your email has been verified successfully.
            You can now sign in.
          </div>
        )}

      {/* Session initialization */}
      {isInitializing && (
        <div
          role="status"
          className="mb-6 flex items-center gap-3 rounded-xl bg-slate-100 p-4 text-sm text-slate-600"
        >
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Checking your session...
        </div>
      )}

      {/* Authentication error */}
      {formError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />

            <div>
              <p className="text-sm leading-relaxed text-red-800">
                {formError}
              </p>

              {requiresVerification && (
                <Link
                  to="/verify-email"
                  state={{
                    email: email.trim(),
                    from: redirectPath,
                  }}
                  className="mt-3 inline-flex text-sm font-semibold text-red-700 underline"
                >
                  Verify your email
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Login form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >
        <div>
          <label
            htmlFor="login-email"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Email address
          </label>

          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) =>
                handleInputChange(
                  setEmail,
                  event.target.value
                )
              }
              disabled={formDisabled}
              required
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Password
          </label>

          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) =>
                handleInputChange(
                  setPassword,
                  event.target.value
                )
              }
              disabled={formDisabled}
              required
              className={`${inputClass} pr-12`}
            />

            <button
              type="button"
              onClick={() =>
                setShowPassword((previous) => !previous)
              }
              disabled={formDisabled}
              aria-label={
                showPassword
                  ? 'Hide password'
                  : 'Show password'
              }
              className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700 disabled:cursor-not-allowed"
            >
              {showPassword ? (
                <EyeOff className="h-5 w-5" />
              ) : (
                <Eye className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={formDisabled}
          aria-busy={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <LoaderCircle className="h-5 w-5 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="h-5 w-5" />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  )
}
