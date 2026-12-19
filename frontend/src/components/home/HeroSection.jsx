
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ShieldCheck,
  ScanLine,
  Zap,
  RefreshCw,
} from 'lucide-react'

import AuditPreview from './AuditPreview'

const highlights = [
  {
    icon: ScanLine,
    label: 'AI-assisted detection',
  },
  {
    icon: Zap,
    label: 'Electrical assessment',
  },
  {
    icon: RefreshCw,
    label: 'Safety reassessment',
  },
]

function HeroSection() {
  return (
    <section className="relative isolate overflow-hidden bg-slate-900">

      {/* Background lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-0 h-96 w-96 rounded-full bg-orange-500/10 blur-3xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 py-16 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-24">

        {/* Left content */}
        <div>
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-orange-500/25 bg-orange-500/10 px-4 py-2">
            <ShieldCheck className="h-4 w-4 text-orange-400" />

            <span className="text-xs font-semibold uppercase tracking-wider text-orange-400">
              AI-powered winter home safety
            </span>
          </div>

          <h1 className="text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
            A warmer home.
            <span className="mt-2 block text-orange-500">
              A safer winter.
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Identify potential heating hazards, assess electrical
            loads, and discover practical corrective actions
            with HeatSafe's AI-assisted home safety audit.
          </p>

          <p className="mt-4 font-medium tracking-wide text-slate-400">
            Detect. Correct. Protect.
          </p>

          {/* Call-to-action buttons */}
          <div className="mt-9 flex flex-col gap-4 sm:flex-row">

            <Link
              to="/audit"
              className="inline-flex min-h-14 items-center justify-center gap-3 rounded-xl bg-orange-500 px-7 py-4 font-semibold text-slate-950 transition-colors hover:bg-orange-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-400"
            >
              <ScanLine className="h-5 w-5" />
              Start Safety Audit
              <ArrowRight className="h-5 w-5" />
            </Link>

            <Link
              to="/about"
              className="inline-flex min-h-14 items-center justify-center rounded-xl border border-slate-600 bg-slate-800 px-7 py-4 font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Learn More
            </Link>

          </div>

          {/* Capability highlights */}
          <div className="mt-10 flex flex-wrap gap-x-5 gap-y-4">
            {highlights.map((item) => {
              const Icon = item.icon

              return (
                <div
                  key={item.label}
                  className="flex items-center gap-2 text-sm text-slate-400"
                >
                  <Icon className="h-4 w-4 shrink-0 text-orange-400" />
                  {item.label}
                </div>
              )
            })}
          </div>

          <div className="mt-8 flex items-start gap-2 border-t border-slate-800 pt-6">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />

            <p className="max-w-lg text-xs leading-relaxed text-slate-400">
              HeatSafe provides safety awareness and guidance.
              It does not replace professional safety inspections.
            </p>
          </div>
        </div>

        {/* Right content */}
        <AuditPreview />

      </div>
    </section>
  )
}

export default HeroSection
