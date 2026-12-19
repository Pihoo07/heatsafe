
import { useState } from 'react'
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  Menu,
  X,
  ArrowRight,
  LogIn,
  LogOut,
  UserRound,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import Logo from '../common/Logo'
import useAuth from '../../hooks/useAuth.js'
import useAudit from '../../hooks/useAudit.js'

const navLinks = [
  { label: 'Home', path: '/' },
  { label: 'About', path: '/about' },
]

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  const location = useLocation()
  const navigate = useNavigate()

  const {
    user,
    isAuthenticated,
    isInitializing,
    isLoading,
    isMockMode,
    signOut,
  } = useAuth()

  const { resetAudit } = useAudit()

  const dark =
    location.pathname === '/' ||
    location.pathname === '/about'

  const linkStyle = ({ isActive }) =>
    `text-sm font-semibold transition-colors ${
      isActive
        ? 'text-heat'
        : dark
          ? 'text-slate-300 hover:text-white'
          : 'text-slate-600 hover:text-heat'
    }`

  const accountName =
    user?.email ||
    user?.username ||
    'My account'

  const auditPath =
    isMockMode || isAuthenticated
      ? '/audit'
      : '/login'

  const auditLinkState =
    auditPath === '/login'
      ? { from: '/audit' }
      : undefined

  function closeMenu() {
    setMenuOpen(false)
  }

  function handleLogout() {
    setLogoutError('')

    const result = signOut()

    if (!result.success) {
      setLogoutError(
        result.message ||
        'Unable to sign out. Please try again.'
      )
      return
    }

    // Remove private audit data from frontend memory.
    resetAudit()

    closeMenu()

    navigate('/login', {
      replace: true,
    })
  }

  function renderAccountControls(mobile = false) {
    if (isInitializing) {
      return (
        <div
          role="status"
          className={`flex items-center gap-2 text-sm ${
            dark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          <LoaderCircle className="h-4 w-4 animate-spin" />
          <span>Checking session...</span>
        </div>
      )
    }

    if (isAuthenticated && !isMockMode) {
      return (
        <div
          className={
            mobile
              ? 'flex flex-col gap-4'
              : 'flex items-center gap-4'
          }
        >
          {/* Current user */}
          <div
            className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2 ${
              dark
                ? 'border-slate-700 bg-white/5 text-slate-200'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <UserRound
              size={17}
              className="shrink-0 text-heat"
            />

            <span
              title={accountName}
              className={`truncate text-xs font-semibold ${
                mobile ? 'max-w-full' : 'max-w-36'
              }`}
            >
              {accountName}
            </span>
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoading}
            className={`inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              dark
                ? 'text-slate-300 hover:text-orange-400'
                : 'text-slate-600 hover:text-heat'
            }`}
          >
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      )
    }

    return (
      <div
        className={
          mobile
            ? 'flex flex-col gap-4'
            : 'flex items-center gap-4'
        }
      >
        {/* Login */}
        <NavLink
          to="/login"
          className={(state) =>
            `inline-flex items-center gap-2 ${linkStyle(state)}`
          }
          onClick={closeMenu}
        >
          <LogIn size={17} />
          Sign in
        </NavLink>

        {/* Registration */}
        <NavLink
          to="/register"
          onClick={closeMenu}
          className={({ isActive }) =>
            `inline-flex items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
              isActive
                ? 'border-orange-500 bg-orange-500/10 text-heat'
                : dark
                  ? 'border-slate-700 text-slate-200 hover:border-orange-500 hover:text-orange-400'
                  : 'border-slate-300 text-slate-700 hover:border-orange-500 hover:text-heat'
            }`
          }
        >
          Create account
        </NavLink>
      </div>
    )
  }

  return (
    <header
      className={`sticky top-0 z-50 border-b backdrop-blur-xl ${
        dark
          ? 'border-slate-800 bg-midnight/95'
          : 'border-slate-200 bg-white/95'
      }`}
    >
      <nav
        aria-label="Main navigation"
        className="page-container flex min-h-20 items-center justify-between gap-4"
      >
        {/* HeatSafe logo */}
        <Link
          to="/"
          onClick={closeMenu}
          className="shrink-0"
        >
          <Logo dark={dark} />
        </Link>

        {/* Desktop navigation */}
        <div className="hidden items-center gap-5 lg:flex xl:gap-7">

          {navLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.path === '/'}
              className={linkStyle}
            >
              {link.label}
            </NavLink>
          ))}

          <div
            className={`h-7 w-px ${
              dark
                ? 'bg-slate-700'
                : 'bg-slate-200'
            }`}
            aria-hidden="true"
          />

          {renderAccountControls()}

          <Link
            to={auditPath}
            state={auditLinkState}
            className="btn-primary whitespace-nowrap"
          >
            Start Safety Audit
            <ArrowRight size={17} />
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          aria-label={
            menuOpen ? 'Close menu' : 'Open menu'
          }
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() =>
            setMenuOpen((previous) => !previous)
          }
          className={`rounded-lg p-2 lg:hidden ${
            dark
              ? 'text-white'
              : 'text-midnight'
          }`}
        >
          {menuOpen ? (
            <X size={26} />
          ) : (
            <Menu size={26} />
          )}
        </button>
      </nav>

      {/* Logout error */}
      {logoutError && (
        <div className="page-container pb-3">
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            <AlertCircle
              size={18}
              className="mt-0.5 shrink-0"
            />

            <span className="flex-1">
              {logoutError}
            </span>

            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setLogoutError('')}
              className="shrink-0 text-red-600 hover:text-red-800"
            >
              <X size={17} />
            </button>
          </div>
        </div>
      )}

      {/* Mobile navigation */}
      {menuOpen && (
        <div
          id="mobile-navigation"
          className={`border-t lg:hidden ${
            dark
              ? 'border-slate-800 bg-midnight'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="page-container flex flex-col gap-5 py-5">

            {navLinks.map((link) => (
              <NavLink
                key={link.path}
                to={link.path}
                end={link.path === '/'}
                className={linkStyle}
                onClick={closeMenu}
              >
                {link.label}
              </NavLink>
            ))}

            <div
              className={`border-t pt-5 ${
                dark
                  ? 'border-slate-800'
                  : 'border-slate-200'
              }`}
            >
              {renderAccountControls(true)}
            </div>

            <Link
              to={auditPath}
              state={auditLinkState}
              className="btn-primary"
              onClick={closeMenu}
            >
              Start Safety Audit
              <ArrowRight size={17} />
            </Link>

          </div>
        </div>
      )}
    </header>
  )
}

export default Navbar
