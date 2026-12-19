import { useId } from 'react'

import {
  ListChecks,
  CheckCircle2,
  ShieldAlert,
  Info,
  Trash2,
} from 'lucide-react'

import {
  SeverityBadge,
} from './AuditRiskSummary.jsx'

import {
  formatLabel,
} from '../../utils/formatters.js'

const borderStyles = {
  critical: 'border-l-red-500',
  high: 'border-l-orange-500',
  medium: 'border-l-amber-500',
  low: 'border-l-blue-500',
}

const findingStatusStyles = {
  supported: {
    label: 'Evidence supported',
    className: 'bg-blue-50 text-blue-700',
  },

  user_confirmed: {
    label: 'User confirmed',
    className: 'bg-blue-50 text-blue-700',
  },

  user_disputed: {
    label: 'User disputed',
    className: 'bg-orange-50 text-orange-700',
  },

  unverified: {
    label: 'Unverified',
    className: 'bg-amber-50 text-amber-800',
  },

  resolved: {
    label: 'Reported as resolved',
    className: 'bg-green-50 text-green-700',
  },
}

export default function CorrectiveActionCard({
  hazard,
  index,
  action = '',
  onChange,
  isMockMode = false,
}) {
  const inputId = useId()

  const hasReportedAction =
    action.trim().length > 0

  const recommendations = Array.isArray(
    hazard.recommendations
  )
    ? hazard.recommendations
    : []

  const findingStatus =
    findingStatusStyles[hazard.finding_status] || {
      label: 'Status unavailable',
      className: 'bg-slate-100 text-slate-600',
    }

  const verificationPending =
    hazard.verification_required === true

  const isDisputed =
    hazard.finding_status === 'user_disputed'

  const isUnverified =
    hazard.finding_status === 'unverified'

  return (
    <article
      className={`
        min-w-0 rounded-2xl border
        border-slate-200 border-l-4
        bg-white p-5 shadow-sm sm:p-6
        ${borderStyles[hazard.severity] ||
          'border-l-slate-400'}
      `}
    >
      {/* Hazard header */}
      <header className="
        flex flex-wrap items-start
        justify-between gap-3
      ">
        <div className="flex min-w-0 gap-3">
          <div className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-xl bg-orange-50
            font-bold text-orange-700
          ">
            {index + 1}
          </div>

          <div className="min-w-0">
            <p className="
              text-xs font-semibold uppercase
              tracking-wider text-slate-500
            ">
              {formatLabel(hazard.category)}
            </p>

            <h3 className="
              mt-1 text-lg font-semibold
              text-slate-900
            ">
              {hazard.title}
            </h3>
          </div>
        </div>

        <SeverityBadge
          severity={hazard.severity}
        />
      </header>

      {/* Finding status */}
      <div className="
        mt-4 flex flex-wrap items-center gap-2
      ">
        <span className={`
          inline-flex rounded-full px-3 py-1
          text-xs font-medium
          ${findingStatus.className}
        `}>
          {findingStatus.label}
        </span>

        {verificationPending && (
          <span className="
            inline-flex rounded-full
            bg-amber-50 px-3 py-1
            text-xs font-medium text-amber-800
          ">
            Clarification pending
          </span>
        )}
      </div>

      <p className="
        mt-4 text-sm leading-relaxed
        text-slate-600
      ">
        {hazard.description}
      </p>

      {/* Critical warning */}
      {hazard.severity === 'critical' && (
        <div className="
          mt-4 flex items-start gap-2
          rounded-xl border border-red-200
          bg-red-50 p-3
        ">
          <ShieldAlert className="
            h-5 w-5 shrink-0 text-red-600
          " />

          <p className="
            text-xs leading-relaxed text-red-800
          ">
            {isMockMode
              ? 'This sample finding illustrates a critical-priority hazard.'
              : 'Prioritize urgent safety precautions. Seek qualified assistance when needed and do not attempt unsafe electrical repairs.'}
          </p>
        </div>
      )}

      {/* Verification uncertainty */}
      {isDisputed ? (
        <div className="
          mt-4 flex items-start gap-2
          rounded-xl border border-orange-200
          bg-orange-50 p-3
        ">
          <Info className="
            h-4 w-4 shrink-0 text-orange-700
          " />

          <p className="
            text-xs leading-relaxed text-orange-800
          ">
            The user has disputed this observation.
            This does not establish that the hazard
            has been resolved. The reported severity
            and safety recommendations remain
            applicable to the potential hazard.
          </p>
        </div>
      ) : (
        (isUnverified || verificationPending) && (
          <div className="
            mt-4 flex items-start gap-2
            rounded-xl border border-amber-200
            bg-amber-50 p-3
          ">
            <Info className="
              h-4 w-4 shrink-0 text-amber-700
            " />

            <p className="
              text-xs leading-relaxed text-amber-800
            ">
              This finding remains uncertain.
              Review the recommendations without
              assuming that the hazard is absent
              or resolved. Do not attempt unsafe
              inspections to confirm it.
            </p>
          </div>
        )
      )}

      {/* Recommendations */}
      <section className="
        mt-5 rounded-xl bg-slate-50 p-4
      ">
        <div className="flex items-center gap-2">
          <ListChecks className="
            h-5 w-5 text-orange-600
          " />

          <h4 className="
            text-sm font-semibold text-slate-900
          ">
            Recommended corrective actions
          </h4>
        </div>

        {recommendations.length > 0 ? (
          <ul className="
            mt-3 list-disc space-y-2 pl-5
            text-sm leading-relaxed
            text-slate-700
          ">
            {recommendations.map(
              (recommendation, itemIndex) => (
                <li key={itemIndex}>
                  {recommendation}
                </li>
              )
            )}
          </ul>
        ) : (
          <p className="
            mt-3 text-sm text-slate-500
          ">
            No specific recommendation was
            returned for this finding.
          </p>
        )}
      </section>

      {/* Record actual changes */}
      <section className="
        mt-5 border-t border-slate-100 pt-5
      ">
        <label
          htmlFor={inputId}
          className="
            block text-sm font-semibold
            text-slate-900
          "
        >
          What changes have you made?
        </label>

        <p className="
          mt-1 text-xs leading-relaxed
          text-slate-500
        ">
          {isMockMode
            ? 'Enter a fictional corrective action for this demonstration.'
            : 'Describe only changes that have actually been made. Leave this blank if no action has been taken.'}
        </p>

        <textarea
          id={inputId}
          rows={3}
          value={action}
          onChange={(event) =>
            onChange(event.target.value)
          }
          placeholder={
            isMockMode
              ? 'Describe a sample improvement...'
              : 'Describe the action taken...'
          }
          className="
            mt-3 w-full resize-y rounded-xl
            border border-slate-300 bg-white
            px-4 py-3 text-sm text-slate-800
            outline-none transition-colors
            placeholder:text-slate-400
            focus:border-orange-500
            focus:ring-2 focus:ring-orange-100
          "
        />

        <div className="
          mt-3 flex flex-wrap items-center
          justify-between gap-3
        ">
          {hasReportedAction ? (
            <div className="
              flex items-center gap-2
              text-xs font-medium text-green-700
            ">
              <CheckCircle2 className="
                h-4 w-4 shrink-0
              " />

              Action reported
            </div>
          ) : (
            <div className="
              flex items-center gap-2
              text-xs text-slate-500
            ">
              <Info className="
                h-4 w-4 shrink-0
              " />

              No action recorded
            </div>
          )}

          {action.length > 0 && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="
                inline-flex items-center gap-1
                text-xs font-medium
                text-slate-500 hover:text-red-600
              "
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {hasReportedAction && (
          <p className="
            mt-3 rounded-lg bg-slate-50 p-3
            text-xs leading-relaxed
            text-slate-700
          ">
            This action is recorded for reassessment.
            It does not establish that the hazard
            has been resolved or that the room
            is safe.
          </p>
        )}
      </section>
    </article>
  )
}
