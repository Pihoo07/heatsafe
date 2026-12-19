
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ShieldCheck,
  LockKeyhole,
  ScanLine,
  ClipboardCheck,
} from 'lucide-react'

import Logo from '../common/Logo'

export default function AuthLayout({
  title,
  description,
  children,
  footer,
}) {
  return (
    <main className="min-h-[calc(100vh-80px)] bg-slate-50">
      <div className="mx-auto grid max-w-7xl lg:min-h-[760px] lg:grid-cols-2">

        {/* Branding panel */}
        <section className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">

          <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-orange-500/10 blur-3xl" />

          <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />

          <div className="relative">

            {/* Shared HeatSafe logo */}
            <Link
              to="/"
              className="inline-flex items-center"
            >
              <Logo dark={true} />
            </Link>

            <div className="mt-16">
              <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/20 bg-orange-500/10 px-4 py-2 text-sm font-medium text-orange-300">
                <ShieldCheck className="h-4 w-4" />
                AI-Assisted Home Safety
              </div>

              <h1 className="mt-6 text-4xl font-bold leading-tight xl:text-5xl">
                A warmer home.
                <span className="block text-orange-400">
                  A safer winter.
                </span>
              </h1>

              <p className="mt-5 max-w-md text-base leading-relaxed text-slate-400">
                Identify potential winter heating hazards,
                understand electrical risks and take
                informed steps toward a safer home.
              </p>
            </div>

            <div className="mt-12 space-y-7">
              {[
                {
                  icon: ScanLine,
                  title: 'AI-assisted safety analysis',
                  description:
                    'Identify potential hazards from room images and safety details.',
                },
                {
                  icon: ClipboardCheck,
                  title: 'Actionable safety recommendations',
                  description:
                    'Review findings and practical corrective actions.',
                },
                {
                  icon: LockKeyhole,
                  title: 'Protected audit access',
                  description:
                    'Access your audits through your own authenticated account.',
                },
              ].map((feature) => (
                <div
                  key={feature.title}
                  className="flex items-start gap-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                    <feature.icon className="h-5 w-5 text-orange-400" />
                  </div>

                  <div>
                    <h2 className="font-semibold text-white">
                      {feature.title}
                    </h2>

                    <p className="mt-1 text-sm leading-relaxed text-slate-400">
                      {feature.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mt-12 border-t border-white/10 pt-6">
            <p className="text-xs leading-relaxed text-slate-500">
              HeatSafe provides AI-assisted safety guidance
              and does not replace professional inspections
              or emergency services.
            </p>
          </div>
        </section>

        {/* Authentication form panel */}
        <section className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-12 xl:px-20">

          <div className="mx-auto w-full max-w-md">

            <Link
              to="/"
              className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-orange-600"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to home
            </Link>

            {/* Mobile branding */}
            <div className="mb-8 lg:hidden">
              <Link
                to="/"
                className="inline-flex items-center"
              >
                <Logo dark={false} />
              </Link>
            </div>

            <div className="mb-8">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                {title}
              </h2>

              {description && (
                <p className="mt-3 text-sm leading-relaxed text-slate-500 sm:text-base">
                  {description}
                </p>
              )}
            </div>

            {children}

            {footer && (
              <div className="mt-8 border-t border-slate-200 pt-6 text-center text-sm text-slate-600">
                {footer}
              </div>
            )}

            <div className="mt-8 flex items-center justify-center gap-2 text-xs text-slate-500">
              <LockKeyhole className="h-3.5 w-3.5" />
              Authentication powered by Amazon Cognito
            </div>

          </div>
        </section>
      </div>
    </main>
  )
}
