
import {
  Navigate,
  Outlet,
  useLocation,
} from 'react-router-dom'
import {
  LoaderCircle,
  ShieldCheck,
} from 'lucide-react'

import useAuth from '../../hooks/useAuth.js'

export default function AuthRouteGuard() {
  const location = useLocation()

  const {
    isMockMode,
    isInitializing,
    isAuthenticated,
  } = useAuth()

  /*
   * Demonstration mode remains accessible
   * without a live Cognito account.
   */
  if (isMockMode) {
    return <Outlet />
  }

  /*
   * Wait for Cognito session restoration before
   * deciding whether authentication is required.
   */
  if (isInitializing) {
    return (
      <main
        className="flex min-h-[65vh] items-center justify-center bg-slate-50 px-5 py-16"
        aria-busy="true"
      >
        <div
          role="status"
          className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50">
            <ShieldCheck className="h-8 w-8 text-orange-500" />
          </div>

          <div className="mt-6 flex justify-center">
            <LoaderCircle className="h-7 w-7 animate-spin text-orange-500" />
          </div>

          <h1 className="mt-5 text-xl font-bold text-slate-900">
            Checking your session
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Please wait while HeatSafe checks your
            authentication status.
          </p>
        </div>
      </main>
    )
  }

  /*
   * Redirect unauthenticated users to login.
   * Preserve the requested audit route.
   */
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname,
          reason: 'AUTH_REQUIRED',
        }}
      />
    )
  }

  /*
   * Authenticated users can continue to the
   * protected audit workflow.
   */
  return <Outlet />
}
