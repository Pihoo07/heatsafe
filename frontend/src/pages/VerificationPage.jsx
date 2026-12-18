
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

  const [answers, setAnswers] = useState(() =>
    Object.fromEntries(
      (auditState.verificationAnswers || []).map(
        (item) => [
          item.question_id,
          item.answer,
        ]
      )
    )
  )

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

    if (!validation.valid || answeredCount === 0) {
      setError(
        'Please complete the required clarification questions.'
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

      setVerificationAnswers(payload.answers)
      setVerificationResult(result)

      // Do not reuse previous answers for a new
      // round of clarification questions.
      setAnswers({})
      setSubmitted(false)

      if (result.remaining_questions.length > 0) {
        setNotice(
          'Findings updated. Additional clarification is available below.'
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
            isMockMode
              ? 'This demonstration supports only the Yes answer for the sample question. Other outcomes require the live backend.'
              : 'One or more answers were rejected. Review your answers.'
          )
          break

        case 'NETWORK_ERROR':
          setError(
            'Unable to connect to the verification service. Your answers have been preserved.'
          )
          break

        case 'REQUEST_TIMEOUT':
          setError(
            'Verification timed out. The server may have processed the request. Review the audit before submitting again.'
          )
          break

        case 'AUDIT_CONFLICT':
          setError(
            'The audit may have changed. Review the current findings before continuing.'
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

  const handleBack = () => {
    if (submissionLockRef.current) return

    setVerificationAnswers(
      questions
        .filter(
          (question) =>
            answers[question.question_id] !== undefined
        )
        .map((question) => ({
          question_id: question.question_id,
          answer: answers[question.question_id],
        }))
    )

    navigate('/audit/results')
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
              not your uploaded room. Select Yes for
              the sample question to demonstrate the
              available verification response.
              Other answers require the live backend.
            </p>
          </div>
        </div>
      )}

      {/* Progress summary */}
      <div className="grid grid-cols-2 gap-3">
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
            Questions answered
          </p>

          <p className="
            mt-2 text-3xl font-bold
            text-green-600
          ">
            {answeredCount}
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
          If you are unsure, use an available
          unknown-answer option rather than guessing.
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
                  disabled={isSubmitting}
                  className="
                    inline-flex items-center
                    justify-center gap-2 rounded-xl
                    bg-orange-600 px-5 py-3
                    text-sm font-semibold text-white
                    hover:bg-orange-700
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
                  onClick={() => navigate('/audit/actions')}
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
                {hazards.length}
              </span>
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
                Your answers provide additional
                context for uncertain findings.
              </li>

              <li>
                The backend evaluates the answers
                and updates applicable hazards.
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
