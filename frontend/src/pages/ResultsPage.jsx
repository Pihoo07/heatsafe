
import { useNavigate } from 'react-router-dom'

import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  ShieldAlert,
  Info,
  Wind,
  LayoutDashboard,
} from 'lucide-react'

import useAudit from '../hooks/useAudit.js'
import auditService from '../services/auditService.js'

import AuditRiskSummary from '../components/audit/AuditRiskSummary.jsx'
import { formatLabel } from '../utils/formatters.js'

import HazardCard from '../components/audit/HazardCard.jsx'

import ElectricalAnalysis from '../components/audit/ElectricalAnalysis.jsx'

import AnnotatedRoomImage from '../components/audit/AnnotatedRoomImage.jsx'

const severityOrder = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

function VentilationSummary({ hazards }) {
  const findings = hazards.filter(
    (hazard) =>
      hazard.category === 'ventilation' ||
      hazard.category === 'carbon_monoxide'
  )

  return (
    <section className="
      rounded-2xl border border-slate-200
      bg-white p-5 shadow-sm
    ">
      <header className="flex items-center gap-2">
        <Wind className="h-5 w-5 text-orange-600" />

        <h2 className="font-semibold text-slate-900">
          Ventilation and air safety
        </h2>
      </header>

      {findings.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {findings.map((hazard) => (
            <li key={hazard.hazard_id}>
              <a
                href={`#hazard-${hazard.hazard_id}`}
                className="text-sm font-medium text-orange-700 hover:underline"
              >
                {hazard.title}
              </a>

              <p className="mt-1 text-xs text-slate-500">
                {formatLabel(hazard.severity)} risk
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          No ventilation-specific hazards were returned
          in this report. This does not establish that
          ventilation is adequate.
        </p>
      )}

      <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
        Carbon monoxide concentration cannot be
        measured from a photograph.
      </p>
    </section>
  )
}

export default function ResultsPage() {
  const navigate = useNavigate()

  const { auditState } = useAudit()

  const report = auditState.currentAudit

  if (!report) {
    return (
      <div className="rounded-2xl border bg-white p-8 text-center">
        <p className="text-slate-600">
          No audit report is available.
        </p>

        <button
          type="button"
          onClick={() => navigate('/audit')}
          className="mt-4 font-semibold text-orange-600"
        >
          Return to Upload
        </button>
      </div>
    )
  }

  const isMockMode =
    auditService.isMockMode() ||
    report.is_mock === true

  const hazards = [...(report.hazards || [])].sort(
    (first, second) =>
      (severityOrder[first.severity] ?? 99) -
      (severityOrder[second.severity] ?? 99)
  )

  const questions =
    report.clarification_questions || []

  const hasQuestions = questions.length > 0

  const handleContinue = () => {
    navigate(
      hasQuestions
        ? '/audit/verify'
        : '/audit/actions'
    )
  }

  return (
    <div className="min-w-0 space-y-6">

      {/* Dashboard header */}
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-7
      ">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-orange-100 p-3 text-orange-600">
            <LayoutDashboard className="h-6 w-6" />
          </div>

          <div className="min-w-0">
            <h2 className="text-2xl font-bold text-slate-900">
              Safety audit results
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Review potential hazards, supporting
              evidence and recommended corrective actions.
            </p>

            <p className="mt-3 break-all text-xs text-slate-500">
              Audit ID: {report.audit_id}
              {' · '}
              {formatLabel(report.audit_status)}
            </p>
          </div>
        </div>
      </section>

      {isMockMode && (
        <div className="
          flex items-start gap-3 rounded-xl
          border border-orange-200
          bg-orange-50 p-4
        ">
          <Info className="h-5 w-5 shrink-0 text-orange-600" />

          <p className="text-sm leading-relaxed text-orange-800">
            This report contains demonstration findings,
            not actual observations or calculations
            derived from your submitted room.
          </p>
        </div>
      )}

      {/* Overall risk and summary */}
      <AuditRiskSummary report={report} />

      {/* Urgent findings */}
      {report.overall_risk === 'critical' && (
        <div
          role="alert"
          className="
            flex items-start gap-3 rounded-xl
            border border-red-200 bg-red-50 p-4
          "
        >
          <ShieldAlert className="h-6 w-6 shrink-0 text-red-600" />

          <div>
            <h3 className="text-sm font-semibold text-red-800">
              {isMockMode
                ? 'Example critical-risk warning'
                : 'Critical findings require attention'}
            </h3>

            <p className="mt-1 text-sm leading-relaxed text-red-700">
              {isMockMode
                ? 'The sample report illustrates hazards that may require urgent corrective action in a real assessment.'
                : 'Do not delay urgent safety precautions while awaiting verification. If there is immediate danger, move to safety and seek appropriate assistance.'}
            </p>
          </div>
        </div>
      )}

      {/* Main dashboard */}
      <div className="
        grid min-w-0 items-start gap-6
        lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]
      ">
        <div className="min-w-0 space-y-5">
          <div className="
            flex flex-wrap items-center
            justify-between gap-3
          ">
            <h2 className="text-xl font-bold text-slate-900">
              Detected hazards
            </h2>

            <span className="text-sm text-slate-500">
              {hazards.length} findings
            </span>
          </div>

          {hazards.length === 0 ? (
            <div className="rounded-xl border bg-white p-6 text-sm text-slate-600">
              No hazard entries were returned.
              Review the assessment limitations before
              interpreting this result.
            </div>
          ) : (
            hazards.map((hazard, index) => (
              <HazardCard
                key={hazard.hazard_id}
                hazard={hazard}
                index={index}
              />
            ))
          )}
        </div>

        <aside className="min-w-0 space-y-5">
          <AnnotatedRoomImage
            key={`${report.audit_id}-${report.object_key}`}
            file={auditState.imageFile}
            report={report}
            hazards={hazards}
            isMockMode={isMockMode}
          />

          <ElectricalAnalysis
            analysis={report.electrical_analysis}
          />

          <VentilationSummary hazards={hazards} />
        </aside>
      </div>

      {/* Assessment limitations */}
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-5 sm:p-6
      ">
        <div className="flex items-center gap-2">
          <Info className="h-5 w-5 text-slate-500" />

          <h2 className="font-semibold text-slate-900">
            Assessment limitations
          </h2>
        </div>

        <ul className="
          mt-4 list-disc space-y-2 pl-5
          text-sm leading-relaxed text-slate-600
        ">
          {(report.limitations || []).map(
            (limitation, index) => (
              <li key={index}>{limitation}</li>
            )
          )}

          <li>
            HeatSafe does not replace a qualified
            professional safety inspection.
          </li>
        </ul>
      </section>

      {/* Next stage */}
      <section className="
        rounded-2xl border border-orange-200
        bg-orange-50 p-5 sm:p-6
      ">
        <div className="flex items-start gap-3">
          <ClipboardCheck className="h-6 w-6 shrink-0 text-orange-600" />

          <div>
            <h2 className="font-semibold text-orange-900">
              {hasQuestions
                ? `${questions.length} clarification question${questions.length === 1 ? '' : 's'} pending`
                : 'Ready to review corrective actions'}
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-orange-800">
              {hasQuestions
                ? 'Answer the clarification questions to help evaluate uncertain findings.'
                : 'Review recommended actions before beginning your reassessment.'}
            </p>
          </div>
        </div>
      </section>

      {/* Navigation */}
      <div className="
        flex flex-col gap-3 rounded-2xl
        border border-slate-200 bg-white
        p-5 sm:flex-row sm:justify-between
      ">
        <button
          type="button"
          onClick={() => navigate('/audit/details')}
          className="
            inline-flex items-center justify-center
            gap-2 rounded-xl border border-slate-300
            px-5 py-3 text-sm font-semibold
            text-slate-700 hover:bg-slate-50
          "
        >
          <ArrowLeft className="h-4 w-4" />
          Review Details
        </button>

        <button
          type="button"
          onClick={handleContinue}
          className="
            inline-flex items-center justify-center
            gap-2 rounded-xl bg-orange-600
            px-5 py-3 text-sm font-semibold
            text-white hover:bg-orange-700
          "
        >
          {hasQuestions
            ? 'Continue to Verification'
            : 'Review Corrective Actions'}

          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
