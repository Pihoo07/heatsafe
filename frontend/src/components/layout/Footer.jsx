
import { Link } from 'react-router-dom'
import Logo from '../common/Logo'
import SafetyDisclaimer from '../common/SafetyDisclaimer'

function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-midnight text-white">
      <div className="page-container py-12">

        <div className="grid gap-10 md:grid-cols-3">

          <div>
            <Logo dark showTagline />

            <p className="mt-5 max-w-sm text-sm leading-relaxed text-slate-400">
              AI-powered winter home safety auditing
              to help households identify potential
              heating and electrical hazards.
            </p>
          </div>

          <div>
            <h3 className="mb-4 font-semibold">
              Quick Links
            </h3>

            <div className="flex flex-col gap-3 text-sm text-slate-400">
              <Link to="/" className="hover:text-heat">
                Home
              </Link>

              <Link to="/about" className="hover:text-heat">
                About HeatSafe
              </Link>

              <Link to="/audit" className="hover:text-heat">
                Start Safety Audit
              </Link>
            </div>
          </div>

          <div>
            <h3 className="mb-4 font-semibold">
              Our Focus
            </h3>

            <div className="space-y-3 text-sm text-slate-400">
              <p>Heating hazard awareness</p>
              <p>Electrical load assessment</p>
              <p>Ventilation safety awareness</p>
              <p>Corrective action and reassessment</p>
            </div>
          </div>

        </div>

        <div className="mt-10">
          <SafetyDisclaimer dark />
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:justify-between">
          <p>
            © {new Date().getFullYear()} HeatSafe.
            All rights reserved.
          </p>

          <p>Detect. Correct. Protect.</p>
        </div>

      </div>
    </footer>
  )
}

export default Footer
