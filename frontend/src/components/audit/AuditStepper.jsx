
import { Check } from 'lucide-react'

import {
  AUDIT_STEPS,
  TOTAL_AUDIT_STEPS,
} from '../../constants/auditSteps.js'

export default function AuditStepper({
  currentStep = 1,
  completedSteps = [],
}) {
  const activeStep =
    AUDIT_STEPS.find(
      (step) => step.step === currentStep
    ) ?? AUDIT_STEPS[0]

  const progress =
    (activeStep.step / TOTAL_AUDIT_STEPS) * 100

  return (
    <section
      aria-label="Audit workflow progress"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      {/* Progress heading */}
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
            Audit progress
          </p>

          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            {activeStep.title}
          </h2>
        </div>

        <span className="shrink-0 rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700">
          Step {activeStep.step} of {TOTAL_AUDIT_STEPS}
        </span>
      </div>

      {/* Desktop stepper */}
      <ol className="hidden grid-cols-8 gap-2 lg:grid">
        {AUDIT_STEPS.map((step) => {
          const isActive =
            step.step === activeStep.step

          const isCompleted =
            completedSteps.includes(step.id) &&
            !isActive

          return (
            <li
              key={step.id}
              aria-current={
                isActive ? 'step' : undefined
              }
              className="relative flex flex-col items-center gap-2"
            >
              {step.step < TOTAL_AUDIT_STEPS && (
                <div
                  aria-hidden="true"
                  className={`absolute left-1/2 top-5 h-0.5 w-full ${
                    isCompleted
                      ? 'bg-emerald-400'
                      : 'bg-slate-200'
                  }`}
                />
              )}

              <div
                className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-orange-600 text-white ring-4 ring-orange-100'
                    : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 bg-slate-100 text-slate-500'
                }`}
              >
                {isCompleted ? (
                  <Check
                    size={18}
                    aria-hidden="true"
                  />
                ) : (
                  step.step
                )}
              </div>

              <span
                className={`text-center text-xs font-medium ${
                  isActive
                    ? 'text-orange-600'
                    : isCompleted
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                }`}
              >
                {step.shortTitle}

                {isCompleted && (
                  <span className="sr-only">
                    {' — completed'}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ol>

      {/* Mobile stage indicators */}
      <ol className="grid grid-cols-8 gap-2 lg:hidden">
        {AUDIT_STEPS.map((step) => {
          const isActive =
            step.step === activeStep.step

          const isCompleted =
            completedSteps.includes(step.id) &&
            !isActive

          return (
            <li
              key={step.id}
              aria-current={
                isActive ? 'step' : undefined
              }
              className="flex flex-col items-center gap-2"
            >
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                  isActive
                    ? 'bg-orange-600 text-white ring-2 ring-orange-100'
                    : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                {isCompleted ? (
                  <Check
                    size={14}
                    aria-hidden="true"
                  />
                ) : (
                  step.step
                )}
              </div>

              <span className="sr-only">
                {step.title}
                {isCompleted ? ' — completed' : ''}
              </span>
            </li>
          )
        })}
      </ol>

      {/* Progress bar */}
      <div className="mt-5">
        <div
          role="progressbar"
          aria-label="Current workflow position"
          aria-valuemin={0}
          aria-valuemax={TOTAL_AUDIT_STEPS}
          aria-valuenow={activeStep.step}
          className="h-2 overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className="h-full rounded-full bg-orange-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
          <span>Workflow position</span>

          <span>
            {activeStep.step} / {TOTAL_AUDIT_STEPS}
          </span>
        </div>
      </div>
    </section>
  )
}
