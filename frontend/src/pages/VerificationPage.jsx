import {
  useEffect,
  useRef,
  useState,
} from 'react'

import { useNavigate } from 'react-router-dom'

import {
  ClipboardCheck,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  LoaderCircle,
  Info,
} from 'lucide-react'

import useAudit from '../hooks/useAudit.js'
import auditService from '../services/auditService.js'

import VerificationQuestion from
  '../components/audit/VerificationQuestion.jsx'

import {
  SeverityBadge,
} from '../components/audit/AuditRiskSummary.jsx'

import {
  isValidVerificationAnswer,
  validateVerificationAnswers,
  createVerificationPayload,
  validateVerificationResponse,
} from '../utils/verificationValidation.js'

export default function VerificationPage() {
  const navigate = useNavigate()

  const {
    auditState,
    setVerificationAnswers,
    setVerificationResult,
  } = useAudit()

  const report = auditState.currentAudit

  const questions =
    report?.clarification_questions || []

  const hazards = report?.hazards || []

  const isMockMode =
    auditService.isMockMode() ||
    report?.is_mock === true

  const [answers, setAnswers] = useState(() => {
    const savedAnswers = new Map(
      (auditState.verificationAnswers || []).map(
        (item) => [
          item.question_id,
          item.answer,
        ]
      )
    )

    return Object.fromEntries(
      questions
        .filter((question) =>
          isValidVerificationAnswer(
            question,
            savedAnswers.get(question.question_id)
          )
        )
        .map((question) => [
          question.question_id,
          savedAnswers.get(question.question_id),
        ])
    )
  })

  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  const mountedRef = useRef(false)
  const submissionLockRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  const validation = validateVerificationAnswers(
    questions,
    answers
  )

  const answeredCount = questions.filter(
    (question) =>
      isValidVerificationAnswer(
        question,
        answers[question.question_id]
      )
  ).length

  const unknownCount = questions.filter(
    (question) =>
      answers[question.question_id] === 'unknown' &&
      isValidVerificationAnswer(
        question,
        answers[question.question_id]
      )
  ).length

  const pendingCount =
    report?.summary?.pending_verification ??
    hazards.filter(
      (hazard) => hazard.verification_required === true
    ).length

  const verificationSummary =
    auditState.verificationResult?.audit_id ===
    report?.audit_id
      ? auditState.verificationResult?.verification_summary
      : null

  const handleAnswerChange = (questionId, answer) => {
    if (submissionLockRef.current) return

    setError(null)
    setNotice(null)

    setAnswers((previous) => {
      const next = {
        ...previous,
        [questionId]: answer,
      }

      if (answer === undefined) {
        delete next[questionId]
      }

      return next
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (submissionLockRef.current || !report) {
      return
    }

    setSubmitted(true)
    setError(null)
    setNotice(null)

    if (answeredCount === 0) {
      setError(
        'Select at least one answer before submitting. You may leave other questions unanswered.'
      )

      return
    }

    if (!validation.valid) {
      setError(
        'One or more selected answers are invalid. Please review your selections.'
      )

      return
    }

    submissionLockRef.current = true
    setIsSubmitting(true)

    try {
      const payload = createVerificationPayload(
        report.audit_id,
        questions,
        answers
      )

      const response =
        await auditService.verifyAudit(payload)

      if (!mountedRef.current) return

      const result = validateVerificationResponse(
        response,
        report
      )

      setVerificationResult(result)

      // Clear submitted selections so that previous
      // answers are not automatically submitted again.
      setVerificationAnswers([])
      setAnswers({})
      setSubmitted(false)

      if (
        result.audit_status === 'awaiting_verification' ||
        result.remaining_questions.length > 0
      ) {
        const remainingCount =
          result.remaining_questions.length

        setNotice(
          `Findings updated. ${remainingCount} ${
            remainingCount === 1
              ? 'clarification question remains'
              : 'clarification questions remain'
          }. You may provide additional answers or review the recommended corrective actions.`
        )
      } else {
        navigate('/audit/actions', {
          replace: true,
        })
      }
    } catch (failure) {
      if (!mountedRef.current) return

      switch (failure?.code) {
        case 'INVALID_ANSWER':
          setError(
            'One or more answers were rejected. Review the available questions and selected answers.'
          )
          break

        case 'NETWORK_ERROR':
          setError(
            'Unable to connect to the verification service. Your answers have been preserved.'
          )
          break

        case 'REQUEST_TIMEOUT':
        case 'ANALYSIS_TIMEOUT':
          setError(
            'Verification timed out. The server may have processed the request. Review the audit before submitting again.'
          )
          break

        case 'AUDIT_CONFLICT':
          setError(
            'The audit may have changed. Review the current findings before continuing.'
          )
          break

        case 'UNAUTHORIZED':
        case 'AUTH_REQUIRED':
          setError(
            'Your session is no longer authorized. Please sign in again.'
          )
          break

        case 'ACCESS_DENIED':
          setError(
            'You do not have permission to verify this audit.'
          )
          break

        case 'AUDIT_NOT_FOUND':
          setError(
            'The audit could not be found. Return to the results or start a new assessment.'
          )
          break

        case 'RATE_LIMIT_EXCEEDED':
          setError(
            'Too many requests. Please wait before submitting again.'
          )
          break

        case 'REQUEST_CANCELLED':
          setError(
            'The verification request was cancelled.'
          )
          break

        default:
          setError(
            'Unable to complete verification. Your answers have been preserved.'
          )
      }
    } finally {
      submissionLockRef.current = false

      if (mountedRef.current) {
        setIsSubmitting(false)
      }
    }
  }

  const saveDraftAnswers = () => {
    setVerificationAnswers(
      questions
        .filter((question) =>
          isValidVerificationAnswer(
            question,
            answers[question.question_id]
          )
        )
        .map((question) => ({
          question_id: question.question_id,
          answer: answers[question.question_id],
        }))
    )
  }

  const handleBack = () => {
    if (submissionLockRef.current) return

    saveDraftAnswers()

    navigate('/audit/results')
  }

  const handleContinue = () => {
    if (submissionLockRef.current) return

    saveDraftAnswers()

    navigate('/audit/actions')
  }

  if (!report) {
    return (
      <div className="
        rounded-2xl border bg-white
        p-8 text-center
      ">
        <p className="text-slate-600">
          No audit report is available.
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
      </div>
    )
  }

  return (
    <div className="min-w-0 space-y-6">

      {/* Header */}
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-7
      ">
        <div className="flex items-start gap-4">
          <div className="
            rounded-xl bg-orange-100
            p-3 text-orange-600
          ">
            <ClipboardCheck className="h-7 w-7" />
          </div>

          <div>
            <h2 className="
              text-2xl font-bold text-slate-900
            ">
              Verify detected hazards
            </h2>

            <p className="
              mt-2 text-sm leading-relaxed
              text-slate-500
            ">
              Clarify uncertain observations using
              information you already know.
              Your answers may help refine the
              existing safety assessment.
            </p>

            <p className="
              mt-2 text-sm leading-relaxed
              text-slate-500
            ">
              You can submit one or more answers
              at a time. Unanswered questions
              remain pending.
            </p>
          </div>
        </div>
      </section>

      {/* Demo disclosure */}
      {isMockMode && (
        <div className="
          flex items-start gap-3 rounded-xl
          border border-orange-200
          bg-orange-50 p-4
        ">
          <Info className="
            h-5 w-5 shrink-0 text-orange-600
          " />

          <div className="
            text-sm leading-relaxed text-orange-800
          ">
            <p className="font-semibold">
              Demonstration verification
            </p>

            <p className="mt-1">
              These questions refer to sample findings,
              not your uploaded room. You can select
              Yes, No or Not sure and submit answers
              individually or together.
            </p>

            <p className="mt-2">
              Verification outcomes are simulated.
              They do not establish the safety of
              your actual room.
            </p>
          </div>
        </div>
      )}

      {/* Progress summary */}
      <div className="
        grid grid-cols-2 gap-3 sm:grid-cols-3
      ">
        <div className="
          rounded-xl border border-slate-200
          bg-white p-4 shadow-sm
        ">
          <p className="text-xs text-slate-500">
            Clarification questions
          </p>

          <p className="
            mt-2 text-3xl font-bold
            text-orange-600
          ">
            {questions.length}
          </p>
        </div>

        <div className="
          rounded-xl border border-slate-200
          bg-white p-4 shadow-sm
        ">
          <p className="text-xs text-slate-500">
            Answers selected
          </p>

          <p className="
            mt-2 text-3xl font-bold
            text-green-600
          ">
            {answeredCount}
          </p>
        </div>

        <div className="
          col-span-2 rounded-xl border
          border-slate-200 bg-white p-4
          shadow-sm sm:col-span-1
        ">
          <p className="text-xs text-slate-500">
            Findings pending verification
          </p>

          <p className="
            mt-2 text-3xl font-bold
            text-amber-600
          ">
            {pendingCount}
          </p>
        </div>
      </div>

      {/* Safety warning */}
      <section className="
        flex items-start gap-3 rounded-xl
        border border-amber-200 bg-amber-50 p-4
      ">
        <ShieldAlert className="
          h-5 w-5 shrink-0 text-amber-700
        " />

        <p className="
          text-sm leading-relaxed text-amber-800
        ">
          Never touch electrical connections,
          move operating heaters or approach unsafe
          equipment to answer a question.
          If you are unsure, select Not sure
          rather than guessing.
        </p>
      </section>

      {notice && (
        <div
          role="status"
          className="
            rounded-xl border border-green-200
            bg-green-50 p-4 text-sm text-green-800
          "
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="
            flex items-start gap-3 rounded-xl
            border border-red-200 bg-red-50
            p-4 text-sm text-red-700
          "
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          {error}
        </div>
      )}

      {/* Latest verification outcome */}
      {verificationSummary && (
        <section className="
          rounded-2xl border border-slate-200
          bg-white p-5 shadow-sm
        ">
          <h3 className="
            font-semibold text-slate-900
          ">
            Latest verification outcome
          </h3>

          <div className="
            mt-4 grid grid-cols-2 gap-3
            sm:grid-cols-4
          ">
            {[
              {
                label: 'Answers submitted',
                value:
                  verificationSummary.questions_answered,
                color: 'text-slate-900',
              },
              {
                label: 'Confirmed',
                value:
                  verificationSummary.hazards_confirmed,
                color: 'text-green-600',
              },
              {
                label: 'Disputed',
                value:
                  verificationSummary.hazards_disputed,
                color: 'text-orange-600',
              },
              {
                label: 'Remaining uncertain',
                value:
                  verificationSummary.hazards_remaining_uncertain,
                color: 'text-amber-600',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="
                  rounded-xl bg-slate-50 p-3
                "
              >
                <p className="
                  text-xs text-slate-500
                ">
                  {item.label}
                </p>

                <p className={`
                  mt-2 text-2xl font-bold
                  ${item.color}
                `}>
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <p className="
            mt-4 text-xs leading-relaxed
            text-slate-500
          ">
            These are the outcomes reported for the
            latest verification submission.
            Confirmation or dispute does not establish
            that a hazard has been resolved.
          </p>
        </section>
      )}

      <div className="
        grid min-w-0 items-start gap-6
        lg:grid-cols-[minmax(0,1fr)_320px]
      ">
        <form
          onSubmit={handleSubmit}
          noValidate
          aria-busy={isSubmitting}
          className="min-w-0 space-y-5"
        >
          {questions.length === 0 ? (
            <section className="
              rounded-2xl border border-slate-200
              bg-white p-8 text-center
            ">
              <CheckCircle2 className="
                mx-auto h-12 w-12 text-green-600
              " />

              <h3 className="
                mt-4 text-lg font-semibold
                text-slate-900
              ">
                No clarification questions pending
              </h3>

              <p className="
                mt-2 text-sm text-slate-500
              ">
                Continue to review the recommended
                corrective actions. This does not
                mean that the room is safe.
              </p>
            </section>
          ) : (
            questions.map((question, index) => (
              <VerificationQuestion
                key={question.question_id}
                question={question}
                hazard={hazards.find(
                  (hazard) =>
                    hazard.hazard_id === question.hazard_id
                )}
                index={index}
                value={answers[question.question_id]}
                onChange={(answer) =>
                  handleAnswerChange(
                    question.question_id,
                    answer
                  )
                }
                error={
                  submitted
                    ? validation.errors[question.question_id]
                    : null
                }
                disabled={isSubmitting}
              />
            ))
          )}

          {/* Submission information */}
          {questions.length > 0 && (
            <section className="
              flex items-start gap-3 rounded-xl
              border border-slate-200
              bg-slate-50 p-4
            ">
              <Info className="
                h-5 w-5 shrink-0 text-slate-500
              " />

              <div className="
                space-y-2 text-sm leading-relaxed
                text-slate-600
              ">
                <p>
                  Submit at least one selected answer.
                  You do not need to answer every
                  question in the same submission.
                </p>

                {answeredCount > 0 &&
                  answeredCount < questions.length && (
                    <p className="
                      font-medium text-amber-700
                    ">
                      {questions.length - answeredCount}{' '}
                      unanswered{' '}
                      {questions.length - answeredCount === 1
                        ? 'question will'
                        : 'questions will'}{' '}
                      remain pending.
                    </p>
                  )}

                {unknownCount > 0 && (
                  <p className="
                    font-medium text-amber-700
                  ">
                    Answers marked Not sure will
                    retain the corresponding uncertainty.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Navigation */}
          <section className="
            rounded-2xl border border-slate-200
            bg-white p-5 shadow-sm
          ">
            <div className="
              flex flex-col gap-3
              sm:flex-row sm:justify-between
            ">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleBack}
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
                Back to Results
              </button>

              {questions.length > 0 ? (
                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    answeredCount === 0 ||
                    !validation.valid
                  }
                  className="
                    inline-flex items-center
                    justify-center gap-2 rounded-xl
                    bg-orange-600 px-5 py-3
                    text-sm font-semibold text-white
                    hover:bg-orange-700
                    disabled:cursor-not-allowed
                    disabled:opacity-50
                  "
                >
                  {isSubmitting ? (
                    <>
                      <LoaderCircle className="
                        h-4 w-4 animate-spin
                      " />
                      Submitting...
                    </>
                  ) : (
                    <>
                      Submit Verification
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              ) : (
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
                  Review Corrective Actions
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>

            {questions.length > 0 && (
              <div className="
                mt-5 border-t border-slate-100 pt-5
              ">
                <p className="
                  text-xs leading-relaxed
                  text-slate-500
                ">
                  You do not need to delay corrective
                  actions while clarification is pending.
                  Unsubmitted selections will be saved
                  locally as drafts, not sent to the
                  verification service.
                </p>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleContinue}
                  className="
                    mt-3 inline-flex w-full
                    items-center justify-center
                    gap-2 rounded-xl border
                    border-orange-200 bg-orange-50
                    px-5 py-3 text-sm font-semibold
                    text-orange-700
                    hover:bg-orange-100
                    disabled:opacity-50
                  "
                >
                  Continue with Pending Verification
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </section>
        </form>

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

            <div className="
              mt-4 flex items-center
              justify-between gap-2
              border-t border-slate-100 pt-4
            ">
              <span className="
                text-sm text-slate-600
              ">
                Total findings
              </span>

              <span className="
                text-lg font-bold text-slate-900
              ">
                {report.summary?.total_hazards ??
                  hazards.length}
              </span>
            </div>

            <div className="
              mt-4 border-t border-slate-100 pt-4
            ">
              <p className="
                text-sm text-slate-600
              ">
                Verification status
              </p>

              <p className={`
                mt-2 text-sm font-semibold
                ${report.audit_status === 'completed'
                  ? 'text-green-700'
                  : 'text-amber-700'}
              `}>
                {report.audit_status === 'completed'
                  ? 'Completed'
                  : 'Awaiting verification'}
              </p>

              <p className="
                mt-2 text-xs leading-relaxed
                text-slate-500
              ">
                Verification completion is not
                a safety certification.
              </p>
            </div>
          </section>

          <section className="
            rounded-2xl border border-slate-200
            bg-white p-5 shadow-sm
          ">
            <h3 className="
              font-semibold text-slate-900
            ">
              How verification works
            </h3>

            <ul className="
              mt-4 list-disc space-y-3 pl-4
              text-sm leading-relaxed text-slate-600
            ">
              <li>
                Yes confirms the reported observation
                using your supplied information.
              </li>

              <li>
                No disputes the observation but
                does not establish hazard resolution.
              </li>

              <li>
                Not sure preserves uncertainty
                and keeps clarification pending.
              </li>

              <li>
                Unanswered questions remain available
                for later verification.
              </li>

              <li>
                Original audit findings are
                preserved for comparison.
              </li>

              <li>
                User confirmation is not
                professional safety verification.
              </li>
            </ul>
          </section>

          {report.overall_risk === 'critical' && (
            <section className="
              rounded-xl border border-red-200
              bg-red-50 p-4
            ">
              <h3 className="
                text-sm font-semibold text-red-800
              ">
                {isMockMode
                  ? 'Sample critical-risk warning'
                  : 'Critical-risk warning'}
              </h3>

              <p className="
                mt-2 text-xs leading-relaxed
                text-red-700
              ">
                {isMockMode
                  ? 'The sample audit remains critical even after clarification.'
                  : 'Do not delay urgent safety precautions while answering verification questions.'}
              </p>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
