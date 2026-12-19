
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
  CheckCircle2,
  Circle,
} from 'lucide-react'

import AuthLayout from '../components/auth/AuthLayout.jsx'
import useAuth from '../hooks/useAuth.js'

const passwordRequirements = [
  {
    label: 'At least 8 characters',
    validate: (value) => value.length >= 8,
  },
  {
    label: 'One uppercase letter',
    validate: (value) => /[A-Z]/.test(value),
  },
  {
    label: 'One lowercase letter',
    validate: (value) => /[a-z]/.test(value),
  },
  {
    label: 'One number',
    validate: (value) => /[0-9]/.test(value),
  },
  {
    label: 'One special character',
    validate: (value) => /[^A-Za-z0-9\s]/.test(value),
  },
]

export default function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()

  const {
    isAuthenticated,
    isInitializing,
    isLoading,
    isMockMode,
    isConfigured,
    signUp,
    clearError,
  } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false)
  const [formError, setFormError] = useState('')

  const requestedPath = location.state?.from

  const redirectPath =
    typeof requestedPath === 'string' &&
    (
      requestedPath === '/audit' ||
      requestedPath.startsWith('/audit/')
    )
      ? requestedPath
      : '/audit'

  const passwordValid = passwordRequirements.every(
    (requirement) => requirement.validate(password)
  )

  const passwordsMatch =
    confirmPassword.length > 0 &&
    password === confirmPassword

  const formDisabled =
    isInitializing ||
    isLoading ||
    isMockMode ||
    !isConfigured

  function handleInputChange(setter, value) {
    setter(value)
    setFormError('')
    clearError()
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (formDisabled) {
      return
    }

    setFormError('')
    clearError()

    const normalizedEmail = email.trim()

    if (!normalizedEmail || !password || !confirmPassword) {
      setFormError('Please complete all required fields.')
      return
    }

    if (!passwordValid) {
      setFormError(
        'Please choose a password that meets all the listed requirements.'
      )
      return
    }

    if (!passwordsMatch) {
      setFormError('Passwords do not match.')
      return
    }

    const result = await signUp(
      normalizedEmail,
      password
    )

    if (!result.success) {
      setFormError(
        result.message ||
        'Unable to create your account. Please try again.'
      )
      return
    }

    if (result.data?.userConfirmed) {
      navigate('/login', {
        replace: true,
        state: {
          email: normalizedEmail,
          from: redirectPath,
        },
      })
      return
    }

    navigate('/verify-email', {
      replace: true,
      state: {
        email: normalizedEmail,
        from: redirectPath,
        registrationSuccess: true,
      },
    })
  }

  if (!isInitializing && isAuthenticated) {
    return <Navigate to={redirectPath} replace />
  }

  const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 disabled:cursor-not-allowed disabled:bg-slate-100'

  return (
    <AuthLayout
      title="Create your account"
      description="Get started with HeatSafe and take informed steps toward a safer winter home."
      footer={
        <p>
          Already have an account?{' '}
          <Link
            to="/login"
            state={{ from: redirectPath }}
            className="font-semibold text-orange-600 transition hover:text-orange-700"
          >
            Sign in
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
                Account registration is disabled in
                demonstration mode. You can explore
                HeatSafe without creating an account.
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
            Account registration is temporarily unavailable.
            Please try again later.
          </p>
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

      {/* Registration error */}
      {formError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />

          <p className="text-sm leading-relaxed text-red-800">
            {formError}
          </p>
        </div>
      )}

      {/* Registration form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >

        {/* Email address */}
        <div>
          <label
            htmlFor="register-email"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Email address
          </label>

          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

            <input
              id="register-email"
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

          <p className="mt-2 text-xs text-slate-500">
            A verification code will be sent to this email.
          </p>
        </div>

        {/* Password */}
        <div>
          <label
            htmlFor="register-password"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Password
          </label>

          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={password}
              onChange={(event) =>
                handleInputChange(
                  setPassword,
                  event.target.value
                )
              }
              disabled={formDisabled}
              aria-describedby="password-requirements"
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

          {/* Live password requirements */}
          <div
            id="password-requirements"
            className="mt-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <p className="mb-3 text-xs font-semibold text-slate-700">
              Password requirements
            </p>

            <div className="space-y-2">
              {passwordRequirements.map((requirement) => {
                const passed =
                  requirement.validate(password)

                return (
                  <div
                    key={requirement.label}
                    className={`flex items-center gap-2 text-xs ${
                      passed
                        ? 'text-emerald-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {passed ? (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    )}

                    <span>
                      {requirement.label}
                      <span className="sr-only">
                        {passed
                          ? ' — requirement met'
                          : ' — requirement not met'}
                      </span>
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Confirm password */}
        <div>
          <label
            htmlFor="register-confirm-password"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Confirm password
          </label>

          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

            <input
              id="register-confirm-password"
              name="confirmPassword"
              type={
                showConfirmPassword ? 'text' : 'password'
              }
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(event) =>
                handleInputChange(
                  setConfirmPassword,
                  event.target.value
                )
              }
              disabled={formDisabled}
              aria-invalid={
                confirmPassword.length > 0 &&
                !passwordsMatch
              }
              required
              className={`${inputClass} pr-12`}
            />

            <button
              type="button"
              onClick={() =>
                setShowConfirmPassword(
                  (previous) => !previous
                )
              }
              disabled={formDisabled}
              aria-label={
                showConfirmPassword
                  ? 'Hide confirmation password'
                  : 'Show confirmation password'
              }
              className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700 disabled:cursor-not-allowed"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-5 w-5" />
              ) : (
                <Eye className="h-5 w-5" />
              )}
            </button>
          </div>

          {confirmPassword.length > 0 && (
            <p
              aria-live="polite"
              className={`mt-2 text-xs ${
                passwordsMatch
                  ? 'text-emerald-600'
                  : 'text-red-600'
              }`}
            >
              {passwordsMatch
                ? 'Passwords match.'
                : 'Passwords do not match.'}
            </p>
          )}
        </div>

        {/* Submit button */}
        <button
          type="submit"
          disabled={formDisabled}
          aria-busy={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <LoaderCircle className="h-5 w-5 animate-spin" />
              Creating your account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight className="h-5 w-5" />
            </>
          )}
        </button>

        <p className="text-center text-xs leading-relaxed text-slate-500">
          You will need to verify your email address
          before accessing your HeatSafe account.
        </p>
      </form>
    </AuthLayout>
  )
}
