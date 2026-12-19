
import { useEffect, useState } from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  Mail,
  KeyRound,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Info,
  MailCheck,
} from 'lucide-react'

import AuthLayout from '../components/auth/AuthLayout.jsx'
import useAuth from '../hooks/useAuth.js'

const RESEND_COOLDOWN = 60

export default function VerifyEmailPage() {
  const navigate = useNavigate()
  const location = useLocation()

  const {
    isAuthenticated,
    isInitializing,
    isLoading,
    isMockMode,
    isConfigured,
    confirmSignUp,
    resendConfirmationCode,
    clearError,
  } = useAuth()

  const [email, setEmail] = useState(
    location.state?.email || ''
  )
  const [code, setCode] = useState('')
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [activeAction, setActiveAction] = useState(null)

  const [cooldown, setCooldown] = useState(
    location.state?.registrationSuccess
      ? RESEND_COOLDOWN
      : 0
  )

  const requestedPath = location.state?.from

  const redirectPath =
    typeof requestedPath === 'string' &&
    (
      requestedPath === '/audit' ||
      requestedPath.startsWith('/audit/')
    )
      ? requestedPath
      : '/audit'

  const registrationSuccess =
    location.state?.registrationSuccess === true

  const formDisabled =
    isInitializing ||
    isLoading ||
    activeAction !== null ||
    isMockMode ||
    !isConfigured

  /*
   * Resend cooldown timer.
   */
  useEffect(() => {
    if (cooldown <= 0) {
      return
    }

    const timer = window.setTimeout(() => {
      setCooldown((previous) =>
        Math.max(0, previous - 1)
      )
    }, 1000)

    return () => {
      window.clearTimeout(timer)
    }
  }, [cooldown])

  function handleEmailChange(event) {
    setEmail(event.target.value)
    setFormError('')
    setSuccessMessage('')
    clearError()
  }

  function handleCodeChange(event) {
    const nextCode = event.target.value
      .replace(/\D/g, '')
      .slice(0, 6)

    setCode(nextCode)
    setFormError('')
    clearError()
  }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  }

  /*
   * Confirm email verification.
   */
  async function handleSubmit(event) {
    event.preventDefault()

    if (formDisabled) {
      return
    }

    setFormError('')
    setSuccessMessage('')
    clearError()

    const normalizedEmail = email.trim()

    if (!isValidEmail(normalizedEmail)) {
      setFormError(
        'Please enter a valid email address.'
      )
      return
    }

    if (!/^\d{6}$/.test(code)) {
      setFormError(
        'Please enter the six-digit verification code.'
      )
      return
    }

    setActiveAction('verify')

    try {
      const result = await confirmSignUp(
        normalizedEmail,
        code
      )

      if (!result.success) {
        setFormError(
          result.message ||
          'Unable to verify your email. Please try again.'
        )
        return
      }

      navigate('/login', {
        replace: true,
        state: {
          email: normalizedEmail,
          verified: true,
          from: redirectPath,
        },
      })
    } finally {
      setActiveAction(null)
    }
  }

  /*
   * Request a new verification code.
   */
  async function handleResend() {
    if (formDisabled || cooldown > 0) {
      return
    }

    setFormError('')
    setSuccessMessage('')
    clearError()

    const normalizedEmail = email.trim()

    if (!isValidEmail(normalizedEmail)) {
      setFormError(
        'Please enter a valid email address before requesting a new code.'
      )
      return
    }

    setActiveAction('resend')

    try {
      const result = await resendConfirmationCode(
        normalizedEmail
      )

      if (!result.success) {
        setFormError(
          result.message ||
          'Unable to resend the verification code.'
        )
        return
      }

      setCode('')
      setCooldown(RESEND_COOLDOWN)

      setSuccessMessage(
        'A new verification code has been requested. Please check your email inbox.'
      )
    } finally {
      setActiveAction(null)
    }
  }

  if (!isInitializing && isAuthenticated) {
    return <Navigate to={redirectPath} replace />
  }

  const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 disabled:cursor-not-allowed disabled:bg-slate-100'

  return (
    <AuthLayout
      title="Verify your email"
      description="Enter the verification code sent to your email address to activate your HeatSafe account."
      footer={
        <p>
          Already verified your email?{' '}
          <Link
            to="/login"
            state={{
              email: email.trim(),
              from: redirectPath,
            }}
            className="font-semibold text-orange-600 transition hover:text-orange-700"
          >
            Sign in
          </Link>
        </p>
      }
    >

      {/* Verification illustration */}
      <div className="mb-6 flex justify-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-orange-100 bg-orange-50">
          <MailCheck className="h-10 w-10 text-orange-500" />
        </div>
      </div>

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
                Email verification is disabled in
                demonstration mode. No verification
                emails will be sent.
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
            Email verification is temporarily unavailable.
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

      {/* Successful registration notice */}
      {registrationSuccess &&
        !isMockMode &&
        !successMessage &&
        !formError && (
          <div
            role="status"
            className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />

            <div>
              <p className="text-sm font-semibold text-emerald-800">
                Account created successfully
              </p>

              <p className="mt-1 text-sm leading-relaxed text-emerald-700">
                Check your email for the verification
                code to complete registration.
              </p>
            </div>
          </div>
        )}

      {/* Resend success */}
      {successMessage && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />

          <p className="text-sm leading-relaxed text-emerald-800">
            {successMessage}
          </p>
        </div>
      )}

      {/* Verification error */}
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

      {/* Verification form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >

        {/* Email address */}
        <div>
          <label
            htmlFor="verification-email"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Email address
          </label>

          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

            <input
              id="verification-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={handleEmailChange}
              disabled={formDisabled}
              required
              className={inputClass}
            />
          </div>
        </div>

        {/* Verification code */}
        <div>
          <label
            htmlFor="verification-code"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Verification code
          </label>

          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

            <input
              id="verification-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              maxLength={6}
              pattern="[0-9]{6}"
              value={code}
              onChange={handleCodeChange}
              disabled={formDisabled}
              required
              aria-describedby="verification-code-help"
              className={`${inputClass} font-mono text-lg tracking-[0.35em]`}
            />
          </div>

          <p
            id="verification-code-help"
            className="mt-2 text-xs leading-relaxed text-slate-500"
          >
            Enter the six-digit code from your
            verification email.
          </p>
        </div>

        {/* Verify button */}
        <button
          type="submit"
          disabled={formDisabled || code.length !== 6}
          aria-busy={activeAction === 'verify'}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {activeAction === 'verify' ? (
            <>
              <LoaderCircle className="h-5 w-5 animate-spin" />
              Verifying email...
            </>
          ) : (
            <>
              Verify email
              <ArrowRight className="h-5 w-5" />
            </>
          )}
        </button>
      </form>

      {/* Resend verification code */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 text-center">
        <p className="text-sm font-semibold text-slate-700">
          Didn&apos;t receive the code?
        </p>

        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Check your spam or junk folder and make sure
          your email address is correct.
        </p>

        <button
          type="button"
          onClick={handleResend}
          disabled={formDisabled || cooldown > 0}
          aria-busy={activeAction === 'resend'}
          className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-orange-600 transition hover:bg-orange-50 hover:text-orange-700 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent"
        >
          {activeAction === 'resend' ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Sending code...
            </>
          ) : cooldown > 0 ? (
            <>
              <RefreshCw className="h-4 w-4" />
              Resend code in {cooldown}s
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" />
              Resend verification code
            </>
          )}
        </button>
      </div>

    </AuthLayout>
  )
}
