
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X, ArrowRight } from 'lucide-react'
import Logo from '../common/Logo'

const navLinks = [
  { label: 'Home', path: '/' },
  { label: 'About', path: '/about' },
]

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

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
        className="page-container flex min-h-20 items-center justify-between"
      >
        <Link to="/" onClick={() => setMenuOpen(false)}>
          <Logo dark={dark} />
        </Link>

        <div className="hidden items-center gap-8 md:flex">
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

          <Link to="/audit" className="btn-primary">
            Start Safety Audit
            <ArrowRight size={17} />
          </Link>
        </div>

        <button
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
          className={`rounded-lg p-2 md:hidden ${
            dark ? 'text-white' : 'text-midnight'
          }`}
        >
          {menuOpen ? <X size={26} /> : <Menu size={26} />}
        </button>
      </nav>

      {menuOpen && (
        <div
          id="mobile-navigation"
          className={`border-t md:hidden ${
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
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </NavLink>
            ))}

            <Link
              to="/audit"
              className="btn-primary"
              onClick={() => setMenuOpen(false)}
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
