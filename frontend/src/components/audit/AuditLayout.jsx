
import {
  Link,
  Outlet,
  useLocation,
} from 'react-router-dom'

import {
  ChevronRight,
  Home,
  Info,
  ShieldCheck,
} from 'lucide-react'

import AuditStepper from './AuditStepper.jsx'

import useAudit from '../../hooks/useAudit.js'

import {
  getAuditStepByPath,
} from '../../constants/auditSteps.js'

import auditService from '../../services/auditService.js'

export default function AuditLayout() {
  const { pathname } = useLocation()

  const { auditState } = useAudit()

  const activeStep = getAuditStepByPath(pathname)

  const currentStep = activeStep?.step ?? 1

  const isMockMode = auditService.isMockMode()

  const completedSteps = []

  // Upload is complete after an object key is available.
  if (auditState.objectKey) {
    completedSteps.push('upload')
  }

  // A successful initial audit confirms that the
  // questionnaire was submitted and analysis completed.
  if (auditState.initialAudit) {
    completedSteps.push('details', 'analyzing')
  }

  // Audit results are available.
  if (auditState.currentAudit) {
    completedSteps.push('results')
  }

  // Verification is complete when a verification
  // response exists and no questions remain.
  if (
    auditState.verificationResult &&
    auditState.currentAudit?.clarification_questions
      ?.length === 0
  ) {
    completedSteps.push('verify')
  }

  // A successful reassessment confirms that the
  // corrective action information was submitted.
  if (auditState.reassessmentResult) {
    completedSteps.push('actions', 'reassess')
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">

        {/* Breadcrumb navigation */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-2 text-sm"
        >
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-slate-500 transition-colors hover:text-orange-600"
          >
            <Home size={15} aria-hidden="true" />
            Home
          </Link>

          <ChevronRight
            size={14}
            className="text-slate-400"
            aria-hidden="true"
          />

          <span
            className="font-medium text-slate-700"
            aria-current="page"
          >
            Safety Audit
          </span>
        </nav>

        {/* Audit workspace heading */}
        <header className="mb-7">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700">
            <ShieldCheck
              size={15}
              aria-hidden="true"
            />
            Guided Safety Assessment
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl">
            Winter Home Safety Audit
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Identify potential heating, electrical and
            ventilation hazards through a guided room
            safety assessment.
          </p>
        </header>

        {/* Workflow progress */}
        <div className="mb-6">
          <AuditStepper
            currentStep={currentStep}
            completedSteps={completedSteps}
          />
        </div>

        {/* Mock mode disclosure */}
        {isMockMode && (
          <div
            role="note"
            className="mb-6 flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4"
          >
            <Info
              size={20}
              className="mt-0.5 shrink-0 text-orange-600"
              aria-hidden="true"
            />

            <div>
              <p className="text-sm font-semibold text-orange-900">
                Demonstration mode
              </p>

              <p className="mt-1 text-sm leading-relaxed text-orange-800">
                This audit uses sample data. Results are
                not based on your actual room image or
                safety details and must not be treated
                as a real safety assessment.
              </p>
            </div>
          </div>
        )}

        {/* Dynamic audit page content */}
        <section
          aria-label={
            activeStep?.title ?? 'Safety audit'
          }
          className="min-w-0"
        >
          <Outlet />
        </section>

        {/* Common safety disclaimer */}
        <aside className="mt-8 flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <ShieldCheck
            size={20}
            className="mt-0.5 shrink-0 text-slate-500"
            aria-hidden="true"
          />

          <div>
            <p className="text-sm font-semibold text-slate-700">
              Important safety information
            </p>

            <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
              HeatSafe identifies potential hazards and
              provides general safety guidance. It does
              not certify that a room is safe or replace
              a qualified professional inspection.
            </p>
          </div>
        </aside>

      </div>
    </div>
  )
}
