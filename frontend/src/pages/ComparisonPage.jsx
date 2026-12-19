
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  ChartNoAxesCombined,
  TrendingDown,
  TrendingUp,
  Minus,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  PlusCircle,
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  ListChecks,
  Info,
  RefreshCw,
  LoaderCircle,
} from 'lucide-react'

import useAudit from '../hooks/useAudit.js'
import auditService from '../services/auditService.js'

import {
  SeverityBadge,
} from '../components/audit/AuditRiskSummary.jsx'

import {
  formatLabel,
} from '../utils/formatters.js'

import {
  validateReassessedAudit,
} from '../utils/reassessmentValidation.js'

const severityLevels = [
  {
    key: 'critical',
    label: 'Critical',
    color: 'bg-red-600',
  },
  {
    key: 'high',
    label: 'High',
    color: 'bg-orange-500',
  },
  {
    key: 'medium',
    label: 'Medium',
    color: 'bg-amber-500',
  },
  {
    key: 'low',
    label: 'Low',
    color: 'bg-blue-500',
  },
]

const statusConfig = {
  addressed: {
    label: 'Addressed',
    icon: CheckCircle2,
    style: 'bg-green-50 text-green-700 border-green-200',
    description:
      'Updated evidence no longer indicates the previous hazard condition.',
  },
  remaining: {
    label: 'Remaining',
    icon: AlertTriangle,
    style: 'bg-orange-50 text-orange-700 border-orange-200',
    description:
      'The hazard remains indicated by available evidence.',
  },
  uncertain: {
    label: 'Uncertain',
    icon: HelpCircle,
    style: 'bg-amber-50 text-amber-700 border-amber-200',
    description:
      'Additional evidence or verification is required.',
  },
  new: {
    label: 'New hazards',
    icon: PlusCircle,
    style: 'bg-red-50 text-red-700 border-red-200',
    description:
      'Hazards newly identified during reassessment.',
  },
}

const trendConfig = {
  improved: {
    label: 'Risk level improved',
    icon: TrendingDown,
    style: 'bg-green-50 text-green-800 border-green-200',
    description:
      'The updated assessment reports a lower comparable risk level. This does not establish that the room is safe.',
  },
  worsened: {
    label: 'Risk level increased',
    icon: TrendingUp,
    style: 'bg-red-50 text-red-800 border-red-200',
    description:
      'The updated assessment reports a higher risk level. Review the remaining and newly identified hazards.',
  },
  unchanged: {
    label: 'Risk level unchanged',
    icon: Minus,
    style: 'bg-amber-50 text-amber-800 border-amber-200',
    description:
      'The overall risk level remains unchanged. Individual findings may still have changed.',
  },
  undetermined: {
    label: 'Risk trend undetermined',
    icon: HelpCircle,
    style: 'bg-slate-50 text-slate-700 border-slate-200',
    description:
      'Available evidence is insufficient to establish a comparable risk trend.',
  },
}

function Section({
  title,
  description,
  icon: Icon,
  children,
}) {
  return (
    <section className="
      min-w-0 rounded-2xl border
      border-slate-200 bg-white
      p-5 shadow-sm sm:p-6
    ">
      <div className="mb-5 flex items-start gap-3">
        <div className="
          shrink-0 rounded-xl bg-orange-100
          p-3 text-orange-600
        ">
          <Icon className="h-5 w-5" />
        </div>

        <div>
          <h3 className="
            text-lg font-semibold text-slate-900
          ">
            {title}
          </h3>

          {description && (
            <p className="
              mt-1 text-sm leading-relaxed
              text-slate-500
            ">
              {description}
            </p>
          )}
        </div>
      </div>

      {children}
    </section>
  )
}

function RiskSnapshot({ title, snapshot }) {
  return (
    <section className="
      rounded-2xl border border-slate-200
      bg-white p-5 shadow-sm sm:p-6
    ">
      <p className="
        text-xs font-semibold uppercase
        tracking-wider text-slate-500
      ">
        {title}
      </p>

      <div className="
        mt-4 flex flex-wrap items-center
        justify-between gap-3
      ">
        <SeverityBadge
          severity={snapshot.overall_risk}
        />

        <div className="text-right">
          <p className="
            text-3xl font-bold text-slate-900
          ">
            {snapshot.total_hazards}
          </p>

          <p className="text-xs text-slate-500">
            Reported hazards
          </p>
        </div>
      </div>

      <div className="
        mt-5 grid grid-cols-2 gap-3
        border-t border-slate-100 pt-5
        sm:grid-cols-4
      ">
        {severityLevels.map((level) => (
          <div
            key={level.key}
            className="rounded-xl bg-slate-50 p-3"
          >
            <div className="flex items-center gap-2">
              <span
                className={`
                  h-2 w-2 rounded-full
                  ${level.color}
                `}
              />

              <p className="text-xs text-slate-500">
                {level.label}
              </p>
            </div>

            <p className="
              mt-2 text-xl font-bold
              text-slate-900
            ">
              {snapshot[level.key]}
            </p>
          </div>
        ))}
      </div>

      <p className="
        mt-4 break-all text-xs text-slate-400
      ">
        Audit ID: {snapshot.audit_id}
      </p>
    </section>
  )
}

function RiskTrend({ changes }) {
  const config =
    trendConfig[changes.risk_trend] ||
    trendConfig.undetermined

  const Icon = config.icon
  const difference = changes.hazard_count_change
  const count = Math.abs(difference)
  const noun = count === 1 ? 'hazard' : 'hazards'

  const countMessage =
    difference < 0
      ? `${count} fewer reported ${noun}`
      : difference > 0
        ? `${count} additional reported ${noun}`
        : 'No change in total hazard count'

  return (
    <section
      className={`
        rounded-2xl border p-5 sm:p-6
        ${config.style}
      `}
    >
      <div className="
        flex flex-col gap-4
        sm:flex-row sm:items-start
      ">
        <Icon className="h-8 w-8 shrink-0" />

        <div className="flex-1">
          <h3 className="text-xl font-bold">
            {config.label}
          </h3>

          <p className="mt-2 text-sm leading-relaxed">
            {config.description}
          </p>

          <p className="mt-3 text-sm font-semibold">
            {countMessage}
          </p>
        </div>
      </div>
    </section>
  )
}

function ComparisonChart({ before, after }) {
  const maximum = Math.max(
    1,
    ...severityLevels.flatMap((level) => [
      before[level.key],
      after[level.key],
    ])
  )

  return (
    <div>
      <div className="
        mb-6 flex flex-wrap gap-5
        text-xs text-slate-600
      ">
        <div className="flex items-center gap-2">
          <span className="
            h-3 w-3 rounded bg-slate-300
          " />
          Before
        </div>

        <div className="flex items-center gap-2">
          <span className="
            h-3 w-3 rounded bg-orange-500
          " />
          After
        </div>
      </div>

      <div className="space-y-6">
        {severityLevels.map((level) => (
          <div key={level.key}>
            <p className="
              mb-2 text-sm font-semibold
              text-slate-700
            ">
              {level.label}
            </p>

            <div className="space-y-2">
              {[
                {
                  label: 'Before',
                  value: before[level.key],
                  color: 'bg-slate-300',
                },
                {
                  label: 'After',
                  value: after[level.key],
                  color: 'bg-orange-500',
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-3"
                >
                  <span className="
                    w-12 shrink-0 text-xs
                    text-slate-500
                  ">
                    {item.label}
                  </span>

                  <div className="
                    h-4 flex-1 overflow-hidden
                    rounded-full bg-slate-100
                  ">
                    <div
                      role="img"
                      aria-label={
                        `${level.label}, ${item.label}: ${item.value}`
                      }
                      className={`
                        h-full rounded-full
                        ${item.color}
                      `}
                      style={{
                        width:
                          `${item.value / maximum * 100}%`,
                      }}
                    />
                  </div>

                  <span className="
                    w-8 text-right text-sm
                    font-semibold text-slate-700
                  ">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="
        mt-6 text-xs leading-relaxed
        text-slate-500
      ">
        Bars represent reported hazard counts,
        not a percentage safety score.
      </p>
    </div>
  )
}

function ChangeSummary({ changes }) {
  const metrics = [
    {
      key: 'addressed',
      value: changes.addressed_hazards,
    },
    {
      key: 'remaining',
      value: changes.remaining_hazards,
    },
    {
      key: 'uncertain',
      value: changes.uncertain_hazards,
    },
    {
      key: 'new',
      value: changes.new_hazards,
    },
  ]

  return (
    <div className="
      grid grid-cols-2 gap-3 lg:grid-cols-4
    ">
      {metrics.map((metric) => {
        const config = statusConfig[metric.key]
        const Icon = config.icon

        return (
          <div
            key={metric.key}
            className={`
              rounded-xl border p-4
              ${config.style}
            `}
          >
            <Icon className="h-5 w-5" />

            <p className="mt-3 text-3xl font-bold">
              {metric.value}
            </p>

            <p className="mt-1 text-sm font-semibold">
              {config.label}
            </p>

            <p className="
              mt-2 text-xs leading-relaxed
            ">
              {metric.value === 0
                ? `No ${config.label.toLowerCase()} reported.`
                : config.description}
            </p>
          </div>
        )
      })}
    </div>
  )
}

/*
 * Image preview synchronized directly with the DOM.
 * No synchronous React state update inside useEffect.
 * Object URLs are released when the image changes
 * or the component unmounts.
 */
function RoomPhoto({ file, title }) {
  const imageRef = useRef(null)
  const [failedFile, setFailedFile] = useState(null)

  const hasFailed =
    Boolean(file) && failedFile === file

  useEffect(() => {
    const image = imageRef.current

    if (!file || !image || hasFailed) {
      return
    }

    const url = URL.createObjectURL(file)

    image.src = url

    return () => {
      image.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }, [file, hasFailed])

  return (
    <div className="
      min-w-0 overflow-hidden rounded-xl
      border border-slate-200
    ">
      <div className="
        border-b border-slate-200
        bg-slate-50 px-4 py-3
      ">
        <p className="
          text-sm font-semibold text-slate-800
        ">
          {title}
        </p>
      </div>

      <div className="
        flex aspect-[4/3] items-center
        justify-center overflow-hidden
        bg-slate-100
      ">
        {file && !hasFailed ? (
          <img
            ref={imageRef}
            alt={title}
            onError={() => setFailedFile(file)}
            className="
              h-full w-full object-contain
            "
          />
        ) : (
          <div className="
            p-5 text-center text-slate-400
          ">
            <ImageIcon className="
              mx-auto mb-2 h-10 w-10
            " />

            <p className="text-sm">
              {hasFailed
                ? 'Unable to display image'
                : 'Image unavailable'}
            </p>

            {hasFailed && (
              <button
                type="button"
                onClick={() => setFailedFile(null)}
                className="
                  mt-3 inline-flex items-center
                  gap-2 rounded-lg border
                  border-slate-300 bg-white
                  px-3 py-2 text-xs font-semibold
                  text-slate-700 hover:bg-slate-50
                "
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry image
              </button>
            )}
          </div>
        )}
      </div>

      <div className="p-3">
        <p
          title={file?.name || ''}
          className="truncate text-xs text-slate-500"
        >
          {file?.name || 'No local image available'}
        </p>
      </div>
    </div>
  )
}

function HazardComparisonCard({
  hazard,
  action,
  index,
}) {
  const config =
    statusConfig[hazard.comparison_status] ||
    statusConfig.uncertain

  const Icon = config.icon

  return (
    <article className="
      rounded-xl border border-slate-200
      bg-white p-4 sm:p-5
    ">
      <div className="
        flex flex-wrap items-start
        justify-between gap-3
      ">
        <div className="flex items-start gap-3">
          <span className="
            flex h-8 w-8 shrink-0 items-center
            justify-center rounded-lg
            bg-orange-50 text-sm font-bold
            text-orange-700
          ">
            {index + 1}
          </span>

          <h4 className="
            pt-1 font-semibold text-slate-900
          ">
            {hazard.title}
          </h4>
        </div>

        <span
          className={`
            inline-flex items-center gap-1.5
            rounded-full border px-3 py-1
            text-xs font-semibold
            ${config.style}
          `}
        >
          <Icon className="h-3.5 w-3.5" />
          {hazard.comparison_status === 'new'
            ? 'New hazard'
            : config.label}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="mb-2 text-xs text-slate-500">
            Previous severity
          </p>

          {hazard.previous_severity ? (
            <SeverityBadge
              severity={hazard.previous_severity}
            />
          ) : (
            <span className="text-xs text-slate-500">
              Not previously reported
            </span>
          )}
        </div>

        <div className="rounded-xl bg-slate-50 p-3">
          <p className="mb-2 text-xs text-slate-500">
            Updated severity
          </p>

          {hazard.current_severity ? (
            <SeverityBadge
              severity={hazard.current_severity}
            />
          ) : (
            <span className="text-xs text-slate-500">
              No matched active severity
            </span>
          )}
        </div>
      </div>

      {hazard.message && (
        <p className="
          mt-4 text-sm leading-relaxed
          text-slate-600
        ">
          {hazard.message}
        </p>
      )}

      {hazard.evidence?.length > 0 && (
        <div className="mt-4">
          <h5 className="
            text-sm font-semibold text-slate-800
          ">
            Comparison evidence
          </h5>

          <ul className="
            mt-2 list-disc space-y-1 pl-5
            text-sm leading-relaxed text-slate-600
          ">
            {hazard.evidence.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {action && (
        <div className="
          mt-4 rounded-xl border
          border-slate-200 bg-slate-50 p-4
        ">
          <p className="
            text-xs font-semibold text-slate-700
          ">
            User-reported corrective action
          </p>

          <p className="
            mt-2 whitespace-pre-wrap break-words
            text-sm leading-relaxed text-slate-600
          ">
            {action.action_taken}
          </p>

          <p className="mt-2 text-xs text-slate-500">
            Reporting an action does not
            independently verify its effectiveness.
          </p>
        </div>
      )}
    </article>
  )
}

export default function ComparisonPage() {
  const navigate = useNavigate()

  const {
    auditState,
    setReassessedAudit,
    resetAudit,
  } = useAudit()

  const result = auditState.reassessmentResult
  const updatedReport = auditState.reassessedAudit

  const correctiveActions =
    auditState.correctiveActions || []

  const [isRetrieving, setIsRetrieving] =
    useState(false)

  const [retrievalError, setRetrievalError] =
    useState(null)

  const [confirmReset, setConfirmReset] =
    useState(false)

  const retrievalLockRef = useRef(false)

  const isMockMode =
    auditService.isMockMode() ||
    result?.is_mock === true

  if (
    !result?.comparison?.before ||
    !result?.comparison?.after ||
    !result?.comparison?.changes
  ) {
    return (
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-8 text-center
      ">
        <ShieldAlert className="
          mx-auto mb-4 h-10 w-10
          text-orange-600
        " />

        <h2 className="
          text-xl font-bold text-slate-900
        ">
          No comparison available
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Complete a reassessment first.
        </p>

        <button
          type="button"
          onClick={() => navigate('/audit/reassess')}
          className="
            mt-5 rounded-xl bg-orange-600
            px-5 py-3 text-sm font-semibold
            text-white hover:bg-orange-700
          "
        >
          Return to Reassessment
        </button>
      </section>
    )
  }

  const { before, after, changes } =
    result.comparison

  const comparisons =
    result.hazard_comparison || []

  const limitations = [
    ...new Set([
      ...(result.limitations || []),
      ...(updatedReport?.limitations || []),
      'HeatSafe does not certify room safety or replace a qualified professional inspection.',
    ]),
  ]

  const retrieveUpdatedReport = async () => {
    if (retrievalLockRef.current) return

    retrievalLockRef.current = true
    setIsRetrieving(true)
    setRetrievalError(null)

    try {
      const response =
        await auditService.getAudit(
          result.new_audit_id
        )

      const report =
        validateReassessedAudit(response, result)

      setReassessedAudit(report)
    } catch {
      setRetrievalError(
        'The complete updated report is currently unavailable. Your comparison remains available.'
      )
    } finally {
      retrievalLockRef.current = false
      setIsRetrieving(false)
    }
  }

  const handleNewAudit = () => {
    resetAudit()

    navigate('/audit', {
      replace: true,
    })
  }

  return (
    <div className="min-w-0 space-y-6">

      {/* Page header */}
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-7
      ">
        <div className="flex items-start gap-4">
          <div className="
            shrink-0 rounded-xl bg-orange-100
            p-3 text-orange-600
          ">
            <ChartNoAxesCombined
              className="h-7 w-7"
            />
          </div>

          <div className="min-w-0">
            <h2 className="
              text-2xl font-bold text-slate-900
            ">
              Before and after safety comparison
            </h2>

            <p className="
              mt-2 text-sm leading-relaxed
              text-slate-500
            ">
              Review changes in reported risks,
              individual hazards and updated
              room conditions.
            </p>

            <p className="
              mt-3 break-all text-xs text-slate-400
            ">
              Reassessment ID:
              {' '}{result.reassessment_id}
              {' · '}
              {formatLabel(result.audit_status)}
            </p>
          </div>
        </div>
      </section>

      {/* Demonstration notice */}
      {isMockMode && (
        <div className="
          flex items-start gap-3 rounded-xl
          border border-orange-200
          bg-orange-50 p-4
        ">
          <Info className="
            h-5 w-5 shrink-0 text-orange-600
          " />

          <p className="
            text-sm leading-relaxed
            text-orange-800
          ">
            This comparison contains predefined
            demonstration results. The displayed
            changes are not measured improvements
            in your actual room.
          </p>
        </div>
      )}

      {/* Risk snapshots */}
      <div className="
        grid min-w-0 gap-5 lg:grid-cols-2
      ">
        <RiskSnapshot
          title="Before reassessment"
          snapshot={before}
        />

        <RiskSnapshot
          title="After reassessment"
          snapshot={after}
        />
      </div>

      <RiskTrend changes={changes} />

      {/* Remaining safety concerns */}
      {(
        after.overall_risk === 'critical' ||
        after.overall_risk === 'high'
      ) && (
        <section className="
          flex items-start gap-3 rounded-xl
          border border-red-200
          bg-red-50 p-4
        ">
          <ShieldAlert className="
            h-6 w-6 shrink-0 text-red-600
          " />

          <div>
            <h3 className="font-semibold text-red-800">
              {isMockMode
                ? 'Example remaining safety concerns'
                : 'Significant safety concerns remain'}
            </h3>

            <p className="
              mt-1 text-sm leading-relaxed
              text-red-700
            ">
              {isMockMode
                ? 'The sample updated report still contains significant hazards.'
                : 'Review remaining hazards and recommended precautions. An improved risk level does not mean the room is safe.'}
            </p>
          </div>
        </section>
      )}

      {/* Hazard change summary */}
      <Section
        title="Hazard change summary"
        description="How individual findings changed during reassessment."
        icon={ListChecks}
      >
        <ChangeSummary changes={changes} />
      </Section>

      {/* Chart and room photographs */}
      <div className="
        grid min-w-0 gap-6
        xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]
      ">
        <Section
          title="Hazard severity comparison"
          description="Reported hazard counts before and after reassessment."
          icon={ChartNoAxesCombined}
        >
          <ComparisonChart
            before={before}
            after={after}
          />
        </Section>

        <Section
          title="Room image comparison"
          description="Original and updated photographs displayed for reference."
          icon={ImageIcon}
        >
          <div className="
            grid min-w-0 gap-4 sm:grid-cols-2
          ">
            <RoomPhoto
              title="Original room image"
              file={auditState.imageFile}
            />

            <RoomPhoto
              title="Updated room image"
              file={auditState.reassessmentImageFile}
            />
          </div>

          <p className="
            mt-4 text-xs leading-relaxed
            text-slate-500
          ">
            Photographs alone cannot establish
            electrical safety, exact heater
            clearances or carbon monoxide levels.
          </p>
        </Section>
      </div>

      {/* Individual hazard comparisons */}
      <Section
        title="Individual hazard comparison"
        description="Backend-reported changes and supporting evidence for each matched finding."
        icon={ListChecks}
      >
        {comparisons.length > 0 ? (
          <div className="space-y-4">
            {comparisons.map((hazard, index) => (
              <HazardComparisonCard
                key={
                  `${hazard.previous_hazard_id || 'new'}-${hazard.current_hazard_id || 'none'}-${index}`
                }
                hazard={hazard}
                index={index}
                action={correctiveActions.find(
                  (action) =>
                    action.hazard_id ===
                    hazard.previous_hazard_id
                )}
              />
            ))}
          </div>
        ) : (
          <p className="
            rounded-xl bg-slate-50 p-4
            text-sm text-slate-600
          ">
            No individual comparison entries
            were returned.
          </p>
        )}
      </Section>

      {/* Complete reassessed audit report */}
      <Section
        title="Updated audit report"
        description="Availability of the complete reassessed safety report."
        icon={ShieldAlert}
      >
        {updatedReport ? (
          <div className="space-y-4">
            <div className="
              flex items-center gap-2
              text-sm font-semibold
              text-green-700
            ">
              <CheckCircle2 className="h-5 w-5" />
              Updated report retrieved
            </div>

            <p className="
              break-all text-xs text-slate-500
            ">
              Audit ID: {updatedReport.audit_id}
            </p>

            <p className="text-sm text-slate-600">
              Status:
              {' '}
              {formatLabel(updatedReport.audit_status)}
            </p>

            <div className="space-y-3">
              {updatedReport.hazards.map((hazard) => (
                <div
                  key={hazard.hazard_id}
                  className="
                    rounded-xl border
                    border-slate-200 p-4
                  "
                >
                  <div className="
                    flex flex-wrap items-center
                    justify-between gap-2
                  ">
                    <h4 className="
                      text-sm font-semibold
                      text-slate-900
                    ">
                      {hazard.title}
                    </h4>

                    <SeverityBadge
                      severity={hazard.severity}
                    />
                  </div>

                  <p className="
                    mt-2 text-sm leading-relaxed
                    text-slate-600
                  ">
                    {hazard.description}
                  </p>

                  {hazard.recommendations?.length > 0 && (
                    <ul className="
                      mt-3 list-disc space-y-1
                      pl-5 text-sm text-slate-600
                    ">
                      {hazard.recommendations.map(
                        (item, index) => (
                          <li key={index}>
                            {item}
                          </li>
                        )
                      )}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            {updatedReport.clarification_questions
              ?.length > 0 && (
              <div className="
                rounded-xl border border-amber-200
                bg-amber-50 p-4
                text-sm text-amber-800
              ">
                <p className="font-semibold">
                  Additional verification required
                </p>

                <ul className="
                  mt-2 list-disc space-y-2 pl-5
                ">
                  {updatedReport.clarification_questions
                    .map((question) => (
                      <li key={question.question_id}>
                        {question.question}
                      </li>
                    ))}
                </ul>

                <p className="mt-3 text-xs">
                  These questions remain unresolved
                  in the updated report.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="
            rounded-xl border border-slate-200
            bg-slate-50 p-4
          ">
            <p className="
              text-sm leading-relaxed
              text-slate-600
            ">
              {isMockMode
                ? 'The demonstration fixtures include the comparison response but not the complete updated audit report.'
                : 'The comparison is available, but the complete updated report could not be retrieved.'}
            </p>

            {!isMockMode && (
              <button
                type="button"
                disabled={isRetrieving}
                onClick={retrieveUpdatedReport}
                className="
                  mt-4 inline-flex items-center
                  gap-2 rounded-lg border
                  border-slate-300 bg-white
                  px-4 py-2 text-sm font-semibold
                  text-slate-700
                  hover:bg-slate-100
                  disabled:opacity-50
                "
              >
                {isRetrieving ? (
                  <LoaderCircle className="
                    h-4 w-4 animate-spin
                  " />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}

                {isRetrieving
                  ? 'Retrieving report...'
                  : 'Retry Report Retrieval'}
              </button>
            )}

            {retrievalError && (
              <p
                role="alert"
                className="mt-3 text-sm text-red-600"
              >
                {retrievalError}
              </p>
            )}
          </div>
        )}
      </Section>

      {/* Assessment limitations */}
      <Section
        title="Assessment limitations"
        icon={Info}
      >
        <ul className="
          list-disc space-y-2 pl-5
          text-sm leading-relaxed text-slate-600
        ">
          {limitations.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </Section>

      {/* Workflow completion */}
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-6
      ">
        <div className="flex items-start gap-3">
          <div className="
            shrink-0 rounded-xl bg-green-50
            p-3 text-green-600
          ">
            <CheckCircle2 className="h-7 w-7" />
          </div>

          <div>
            <h3 className="
              text-lg font-semibold text-slate-900
            ">
              Audit workflow completed
            </h3>

            <p className="
              mt-1 text-sm leading-relaxed
              text-slate-500
            ">
              You have reached the final workflow
              stage. Review unresolved findings
              before taking further action.
              Workflow completion is not a
              safety certification.
            </p>
          </div>
        </div>

        {confirmReset ? (
          <div className="
            mt-5 rounded-xl border
            border-amber-200 bg-amber-50 p-4
          ">
            <p className="
              text-sm font-semibold text-amber-900
            ">
              Start a new audit?
            </p>

            <p className="mt-2 text-sm text-amber-800">
              This will clear the current
              frontend session, including room
              images, questionnaire answers
              and comparison results. It does
              not delete stored backend records.
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="
                  rounded-lg border border-slate-300
                  bg-white px-4 py-2 text-sm
                  font-semibold text-slate-700
                  hover:bg-slate-50
                "
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleNewAudit}
                className="
                  rounded-lg bg-orange-600
                  px-4 py-2 text-sm font-semibold
                  text-white hover:bg-orange-700
                "
              >
                Confirm New Audit
              </button>
            </div>
          </div>
        ) : (
          <div className="
            mt-6 flex flex-col gap-3
            sm:flex-row sm:flex-wrap
            sm:justify-between
          ">
            <button
              type="button"
              disabled={isRetrieving}
              onClick={() =>
                navigate('/audit/reassess')
              }
              className="
                inline-flex items-center
                justify-center gap-2 rounded-xl
                border border-slate-300
                px-5 py-3 text-sm font-semibold
                text-slate-700 hover:bg-slate-50
                disabled:opacity-50
              "
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Reassessment
            </button>

            <button
              type="button"
              disabled={isRetrieving}
              onClick={() =>
                navigate('/audit/results')
              }
              className="
                inline-flex items-center
                justify-center gap-2 rounded-xl
                border border-slate-300
                px-5 py-3 text-sm font-semibold
                text-slate-700 hover:bg-slate-50
                disabled:opacity-50
              "
            >
              View Previous Audit
            </button>

            <button
              type="button"
              disabled={isRetrieving}
              onClick={() => setConfirmReset(true)}
              className="
                inline-flex items-center
                justify-center gap-2 rounded-xl
                bg-orange-600 px-5 py-3
                text-sm font-semibold text-white
                hover:bg-orange-700
                disabled:opacity-50
              "
            >
              Start New Audit
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
