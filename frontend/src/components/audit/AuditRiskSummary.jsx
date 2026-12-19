
import { ShieldAlert } from 'lucide-react'
import { formatLabel } from '../../utils/formatters.js'

const riskStyles = {
  critical: 'border-red-200 bg-red-50 text-red-800',
  high: 'border-orange-200 bg-orange-50 text-orange-800',
  medium: 'border-amber-200 bg-amber-50 text-amber-800',
  low: 'border-blue-200 bg-blue-50 text-blue-800',
  undetermined: 'border-slate-200 bg-slate-100 text-slate-700',
  no_hazards_detected:
    'border-slate-200 bg-slate-50 text-slate-700',
}

const riskMessages = {
  critical: 'Potential hazards require urgent attention.',
  high: 'Prioritize the reported high-risk findings.',
  medium: 'Review and address the reported potential hazards.',
  low: 'Review the findings and remaining uncertainties.',
  undetermined:
    'Available information is insufficient to determine risk.',
  no_hazards_detected:
    'No hazards were detected within the assessment scope. This does not establish safety.',
}

export function SeverityBadge({ severity }) {
  return (
    <span
      className={`
        inline-flex rounded-full border
        px-3 py-1 text-xs font-semibold
        ${riskStyles[severity] || riskStyles.undetermined}
      `}
    >
      {formatLabel(severity)}
    </span>
  )
}

export default function AuditRiskSummary({ report }) {
  const risk = report.overall_risk
  const summary = report.summary || {}

  const metrics = [
    {
      label: 'Total hazards',
      value: summary.total_hazards,
      color: 'text-slate-900',
    },
    {
      label: 'Critical',
      value: summary.critical,
      color: 'text-red-600',
    },
    {
      label: 'High',
      value: summary.high,
      color: 'text-orange-600',
    },
    {
      label: 'Medium',
      value: summary.medium,
      color: 'text-amber-600',
    },
    {
      label: 'Low',
      value: summary.low,
      color: 'text-blue-600',
    },
    {
      label: 'Pending verification',
      value: summary.pending_verification,
      color: 'text-slate-700',
    },
  ]

  return (
    <div className="space-y-4">
      <section
        className={`
          rounded-2xl border p-5 sm:p-7
          ${riskStyles[risk] || riskStyles.undetermined}
        `}
      >
        <div className="flex items-start gap-4">
          <ShieldAlert
            className="h-12 w-12 shrink-0"
            aria-hidden="true"
          />

          <div className="min-w-0">
            <p className="
              text-xs font-semibold
              uppercase tracking-wider
            ">
              Overall risk level
            </p>

            <h2 className="
              mt-1 text-3xl font-bold
              sm:text-4xl
            ">
              {formatLabel(risk)}
            </h2>

            <p className="mt-2 text-sm leading-relaxed">
              {riskMessages[risk] ||
                'Risk information is unavailable.'}
            </p>
          </div>
        </div>
      </section>

      <div className="
        grid grid-cols-2 gap-3
        sm:grid-cols-3 xl:grid-cols-6
      ">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="
              min-w-0 rounded-xl border
              border-slate-200 bg-white
              p-4 shadow-sm
            "
          >
            <p className="text-xs font-medium text-slate-500">
              {metric.label}
            </p>

            <p
              className={`
                mt-2 text-2xl font-bold
                ${metric.color}
              `}
            >
              {metric.value ?? '—'}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
