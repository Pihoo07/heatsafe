
import {
  TriangleAlert,
  ClipboardCheck,
  ListChecks,
  Info,
} from 'lucide-react'

import { SeverityBadge } from './AuditRiskSummary.jsx'
import { formatLabel } from '../../utils/formatters.js'
const sourceLabels = {
  visual_ai: 'Visual AI observation',
  calculation: 'Electrical calculation',
  user_input: 'User-reported information',
  rule_engine: 'Safety rule evaluation',
  combined: 'Combined evidence',
}

const borderStyles = {
  critical: 'border-l-red-500',
  high: 'border-l-orange-500',
  medium: 'border-l-amber-500',
  low: 'border-l-blue-500',
}

function DetailList({ title, items, icon: Icon }) {
  if (!Array.isArray(items) || items.length === 0) {
    return null
  }

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <Icon
          className="h-4 w-4 text-slate-500"
          aria-hidden="true"
        />

        <h4 className="text-xs font-semibold text-slate-700">
          {title}
        </h4>
      </div>

      <ul className="
        list-disc space-y-1.5 pl-5
        text-sm leading-relaxed text-slate-600
      ">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

export default function HazardCard({
  hazard,
  index,
}) {
  const needsVerification =
    hazard.verification_required ||
    hazard.finding_status === 'unverified'

  return (
    <article
      id={`hazard-${hazard.hazard_id}`}
      className={`
        scroll-mt-28 min-w-0 rounded-2xl
        border border-l-4 border-slate-200
        bg-white p-5 shadow-sm sm:p-6
        ${borderStyles[hazard.severity] ||
          'border-l-slate-400'}
      `}
    >
      <header className="
        flex flex-wrap items-start
        justify-between gap-3
      ">
        <div className="flex min-w-0 items-start gap-3">
          <div className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-xl bg-orange-50
            font-bold text-orange-700
          ">
            {index + 1}
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium uppercase text-slate-500">
              {formatLabel(hazard.category)}
            </p>

            <h3 className="mt-1 break-words text-lg font-semibold text-slate-900">
              {hazard.title}
            </h3>
          </div>
        </div>

        <SeverityBadge severity={hazard.severity} />
      </header>

      <p className="mt-4 text-sm leading-relaxed text-slate-600">
        {hazard.description}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-600">
          {sourceLabels[hazard.source] ||
            formatLabel(hazard.source)}
        </span>

        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-600">
          Confidence: {formatLabel(hazard.confidence)}
        </span>

        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-600">
          Status: {formatLabel(hazard.finding_status)}
        </span>
      </div>

      {needsVerification && (
        <div className="
          mt-4 flex items-start gap-2
          rounded-xl border border-amber-200
          bg-amber-50 p-3
        ">
          <ClipboardCheck
            className="h-4 w-4 shrink-0 text-amber-700"
            aria-hidden="true"
          />

          <p className="text-xs leading-relaxed text-amber-800">
            This finding remains uncertain or requires
            clarification. Do not interpret it as an
            independently verified observation.
          </p>
        </div>
      )}

      <div className="mt-5 space-y-5 border-t border-slate-200 pt-5">
        <DetailList
          title="Supporting evidence"
          items={hazard.evidence}
          icon={Info}
        />

        <DetailList
          title="Potential consequences"
          items={hazard.potential_consequences}
          icon={TriangleAlert}
        />

        <div className="rounded-xl bg-slate-50 p-4">
          <DetailList
            title="Recommended corrective actions"
            items={hazard.recommendations}
            icon={ListChecks}
          />
        </div>
      </div>
    </article>
  )
}
