
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  ListChecks,
  ShieldAlert,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Camera,
  Info,
  ClipboardList,
} from 'lucide-react'

import useAudit from '../hooks/useAudit.js'
import auditService from '../services/auditService.js'

import CorrectiveActionCard from
  '../components/audit/CorrectiveActionCard.jsx'

import {
  SeverityBadge,
} from '../components/audit/AuditRiskSummary.jsx'

const severityOrder = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

export default function CorrectiveActionsPage() {
  const navigate = useNavigate()

  const {
    auditState,
    setCorrectiveActions,
  } = useAudit()

  const report = auditState.currentAudit

  const isMockMode =
    auditService.isMockMode() ||
    report?.is_mock === true

  const hazards = [...(report?.hazards || [])]
    .sort(
      (first, second) =>
        (severityOrder[first.severity] ?? 99) -
        (severityOrder[second.severity] ?? 99)
    )

  const pendingQuestions =
    report?.clarification_questions || []

  const [actions, setActions] = useState(() =>
    Object.fromEntries(
      (auditState.correctiveActions || []).map(
        (item) => [
          item.hazard_id,
          item.action_taken,
        ]
      )
    )
  )

  const reportedCount = hazards.filter(
    (hazard) =>
      typeof actions[hazard.hazard_id] === 'string' &&
      actions[hazard.hazard_id].trim().length > 0
  ).length

  const totalHazards = hazards.length

  const remainingCount =
    totalHazards - reportedCount

  const progress = totalHazards > 0
    ? Math.round(
        (reportedCount / totalHazards) * 100
      )
    : 0

  const handleActionChange = (
    hazardId,
    value
  ) => {
    setActions((previous) => ({
      ...previous,
      [hazardId]: value,
    }))
  }

  const saveCorrectiveActions = () => {
    const recordedActions = hazards
      .filter(
        (hazard) =>
          typeof actions[hazard.hazard_id] === 'string' &&
          actions[hazard.hazard_id].trim().length > 0
      )
      .map((hazard) => ({
        hazard_id: hazard.hazard_id,
        action_taken:
          actions[hazard.hazard_id].trim(),
      }))

    const previousActions =
      auditState.correctiveActions || []

    // Avoid clearing reassessment results
    // when the recorded actions have not changed.
    const previousMap = new Map(
      previousActions.map((item) => [
        item.hazard_id,
        item.action_taken,
      ])
    )

    const unchanged =
      previousActions.length === recordedActions.length &&
      recordedActions.every(
        (item) =>
          previousMap.get(item.hazard_id) ===
          item.action_taken
      )

    if (!unchanged) {
      setCorrectiveActions(recordedActions)
    }
  }

  const handleBack = () => {
    saveCorrectiveActions()
    navigate('/audit/results')
  }

  const handleContinue = () => {
    saveCorrectiveActions()
    navigate('/audit/reassess')
  }

  const handleVerification = () => {
    saveCorrectiveActions()
    navigate('/audit/verify')
  }

  if (!report) {
    return (
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-8 text-center
      ">
        <p className="text-slate-600">
          No safety audit is available.
        </p>

        <button
          type="button"
          onClick={() => navigate('/audit')}
          className="
            mt-4 font-semibold text-orange-600
          "
        >
          Return to Upload
        </button>
      </section>
    )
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
            rounded-xl bg-orange-100
            p-3 text-orange-600
          ">
            <ListChecks className="h-7 w-7" />
          </div>

          <div>
            <h2 className="
              text-2xl font-bold text-slate-900
            ">
              Corrective actions
            </h2>

            <p className="
              mt-2 text-sm leading-relaxed
              text-slate-500
            ">
              Review prioritized recommendations,
              record improvements and prepare
              for a new safety assessment.
            </p>
          </div>
        </div>
      </section>

      {/* Demo notice */}
      {isMockMode && (
        <section className="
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
            These recommendations belong to
            the demonstration audit. Enter
            fictional changes to test the
            reassessment workflow. They are not
            instructions derived from your
            uploaded photograph.
          </p>
        </section>
      )}

      {/* Tracking summary */}
      <div className="
        grid grid-cols-2 gap-3
        sm:grid-cols-3
      ">
        <div className="
          rounded-xl border border-slate-200
          bg-white p-4 shadow-sm
        ">
          <p className="text-xs text-slate-500">
            Total findings
          </p>

          <p className="
            mt-2 text-3xl font-bold
            text-slate-900
          ">
            {totalHazards}
          </p>
        </div>

        <div className="
          rounded-xl border border-slate-200
          bg-white p-4 shadow-sm
        ">
          <p className="text-xs text-slate-500">
            Actions reported
          </p>

          <p className="
            mt-2 text-3xl font-bold
            text-green-600
          ">
            {reportedCount}
          </p>
        </div>

        <div className="
          col-span-2 rounded-xl border
          border-slate-200 bg-white
          p-4 shadow-sm sm:col-span-1
        ">
          <p className="text-xs text-slate-500">
            Actions not recorded
          </p>

          <p className="
            mt-2 text-3xl font-bold
            text-orange-600
          ">
            {remainingCount}
          </p>
        </div>
      </div>

      {/* Action tracking progress */}
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm
      ">
        <div className="
          flex items-center justify-between
          gap-3
        ">
          <h3 className="
            text-sm font-semibold text-slate-900
          ">
            Action tracking progress
          </h3>

          <span className="
            text-sm font-bold text-green-700
          ">
            {totalHazards > 0
              ? `${progress}%`
              : 'Not applicable'}
          </span>
        </div>

        {totalHazards > 0 && (
          <div
            role="progressbar"
            aria-label="Findings with reported actions"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="
              mt-4 h-3 overflow-hidden
              rounded-full bg-slate-100
            "
          >
            <div
              className="
                h-full rounded-full bg-green-500
                transition-all duration-300
              "
              style={{
                width: `${progress}%`,
              }}
            />
          </div>
        )}

        <p className="
          mt-3 text-xs leading-relaxed
          text-slate-500
        ">
          {reportedCount} of {totalHazards} findings
          have a reported corrective action.
          This measures action tracking only,
          not risk reduction or verified safety.
        </p>
      </section>

      {/* Unanswered verification questions */}
      {pendingQuestions.length > 0 && (
        <section className="
          rounded-xl border border-amber-200
          bg-amber-50 p-4
        ">
          <div className="flex items-start gap-3">
            <ClipboardList className="
              h-5 w-5 shrink-0 text-amber-700
            " />

            <div>
              <p className="
                text-sm font-semibold
                text-amber-800
              ">
                Clarification remains pending
              </p>

              <p className="
                mt-1 text-xs leading-relaxed
                text-amber-800
              ">
                Some findings remain uncertain.
                You can return to verification
                or continue without claiming
                those findings are resolved.
              </p>

              <button
                type="button"
                onClick={handleVerification}
                className="
                  mt-3 text-sm font-semibold
                  text-amber-800 underline
                "
              >
                Return to Verification
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="
        grid min-w-0 items-start gap-6
        lg:grid-cols-[minmax(0,1fr)_320px]
      ">
        {/* Corrective action cards */}
        <main className="min-w-0 space-y-5">
          <div className="
            flex items-center justify-between
            gap-3
          ">
            <h3 className="
              text-lg font-bold text-slate-900
            ">
              Prioritized recommendations
            </h3>

            <span className="
              text-xs text-slate-500
            ">
              {totalHazards} findings
            </span>
          </div>

          {hazards.length > 0 ? (
            hazards.map((hazard, index) => (
              <CorrectiveActionCard
                key={hazard.hazard_id}
                hazard={hazard}
                index={index}
                action={
                  actions[hazard.hazard_id] || ''
                }
                onChange={(value) =>
                  handleActionChange(
                    hazard.hazard_id,
                    value
                  )
                }
                isMockMode={isMockMode}
              />
            ))
          ) : (
            <section className="
              rounded-2xl border border-slate-200
              bg-white p-8 text-center
            ">
              <Info className="
                mx-auto h-10 w-10
                text-slate-400
              " />

              <h3 className="
                mt-4 font-semibold text-slate-900
              ">
                No specific findings returned
              </h3>

              <p className="
                mt-2 text-sm leading-relaxed
                text-slate-500
              ">
                No corrective actions are
                available for this report.
                This does not establish safety.
              </p>
            </section>
          )}
        </main>

        {/* Sidebar */}
        <aside className="min-w-0 space-y-5">
          <section className="
            rounded-2xl border border-slate-200
            bg-white p-5 shadow-sm
          ">
            <h3 className="
              font-semibold text-slate-900
            ">
              Current assessment
            </h3>

            <div className="
              mt-4 flex items-center
              justify-between gap-2
            ">
              <span className="
                text-sm text-slate-600
              ">
                Overall risk
              </span>

              <SeverityBadge
                severity={report.overall_risk}
              />
            </div>

            <p className="
              mt-4 text-xs leading-relaxed
              text-slate-500
            ">
              Recording an action does not
              change the current risk level.
              Reassessment is required to
              evaluate the updated conditions.
            </p>
          </section>

          <section className="
            rounded-2xl border border-slate-200
            bg-white p-5 shadow-sm
          ">
            <div className="
              flex items-center gap-2
            ">
              <Camera className="
                h-5 w-5 text-orange-600
              " />

              <h3 className="
                font-semibold text-slate-900
              ">
                Prepare for reassessment
              </h3>
            </div>

            <ul className="
              mt-4 space-y-4 text-sm
              leading-relaxed text-slate-600
            ">
              {[
                'Record the changes made.',
                'Prepare an updated room photograph.',
                'Use a similar camera angle where practical and safe.',
                'Update changed device and electrical information.',
                'Compare the new assessment with the previous report.',
              ].map((item) => (
                <li
                  key={item}
                  className="
                    flex items-start gap-2
                  "
                >
                  <CheckCircle2 className="
                    mt-0.5 h-4 w-4 shrink-0
                    text-orange-600
                  " />

                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="
            rounded-xl border border-amber-200
            bg-amber-50 p-4
          ">
            <div className="
              flex items-start gap-2
            ">
              <ShieldAlert className="
                h-5 w-5 shrink-0
                text-amber-700
              " />

              <div>
                <h3 className="
                  text-sm font-semibold
                  text-amber-800
                ">
                  Safety first
                </h3>

                <p className="
                  mt-2 text-xs leading-relaxed
                  text-amber-800
                ">
                  Do not perform unsafe repairs
                  or approach hazardous equipment
                  to complete this checklist.
                  Seek qualified assistance when
                  necessary.
                </p>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* Navigation */}
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm
      ">
        <div className="
          mb-5 flex items-start gap-3
          rounded-xl bg-slate-50 p-4
        ">
          <Info className="
            h-5 w-5 shrink-0 text-slate-500
          " />

          <p className="
            text-sm leading-relaxed
            text-slate-600
          ">
            You can continue even if some or
            all corrective actions have not
            been recorded. The next assessment
            will evaluate the updated evidence
            without assuming that any hazard
            has been resolved.
          </p>
        </div>

        <div className="
          flex flex-col gap-3
          sm:flex-row sm:justify-between
        ">
          <button
            type="button"
            onClick={handleBack}
            className="
              inline-flex items-center
              justify-center gap-2 rounded-xl
              border border-slate-300
              px-5 py-3 text-sm font-semibold
              text-slate-700 hover:bg-slate-50
            "
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Results
          </button>

          <button
            type="button"
            onClick={handleContinue}
            className="
              inline-flex items-center
              justify-center gap-2 rounded-xl
              bg-orange-600 px-5 py-3
              text-sm font-semibold text-white
              hover:bg-orange-700
            "
          >
            Continue to Reassessment
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  )
}
