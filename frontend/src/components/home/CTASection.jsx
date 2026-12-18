
import { Link } from 'react-router-dom'

import {
  ShieldCheck,
  ArrowRight,
  ScanLine,
  Camera,
  ClipboardCheck,
} from 'lucide-react'

function CTASection() {
  return (
    <section className="bg-slate-900 py-16 sm:py-20 lg:py-24">

      <div className="mx-auto max-w-7xl px-6 lg:px-8">

        <div className="relative isolate overflow-hidden rounded-3xl border border-orange-500/20 bg-slate-800 px-6 py-14 text-center shadow-2xl sm:px-12 sm:py-20">

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-orange-500/10 blur-[100px]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-24 -z-10 h-80 w-80 rounded-full bg-blue-500/10 blur-[100px]"
          />

          <div className="mx-auto max-w-3xl">

            <div className="mx-auto mb-7 flex h-20 w-20 items-center justify-center rounded-2xl border border-orange-500/30 bg-orange-500/10 text-orange-500">
              <ShieldCheck size={42} strokeWidth={1.7} />
            </div>

            <p className="mb-4 text-sm font-bold uppercase tracking-widest text-orange-400">
              Your Safety Journey Starts Here
            </p>

            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Take the first step toward
              <span className="mt-2 block text-orange-500">
                a safer winter.
              </span>
            </h2>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
              Understand potential heating hazards,
              review electrical concerns and discover
              practical ways to improve your home safety.
            </p>

            <div className="mt-9 flex justify-center">

              <Link
                to="/audit"
                className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-orange-500 px-8 py-4 font-semibold text-slate-950 shadow-lg shadow-orange-500/10 transition-all duration-300 hover:-translate-y-0.5 hover:bg-orange-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-400 sm:w-auto"
              >
                <ScanLine size={21} />

                Start Your Safety Audit

                <ArrowRight size={20} />
              </Link>

            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm text-slate-400">

              <span className="flex items-center gap-2">
                <Camera size={16} className="text-orange-400" />
                Room photograph
              </span>

              <span className="flex items-center gap-2">
                <ClipboardCheck size={16} className="text-orange-400" />
                Guided assessment
              </span>

              <span className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-orange-400" />
                Safety-focused guidance
              </span>

            </div>

            <p className="mt-8 text-xs leading-6 text-slate-400">
              HeatSafe supports informed safety decisions
              and does not provide professional safety
              certification.
            </p>

          </div>

        </div>

      </div>

    </section>
  )
}

export default CTASection
