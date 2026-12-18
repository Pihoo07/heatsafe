
import {
  useEffect,
  useRef,
  useState,
} from 'react'

import { useNavigate } from 'react-router-dom'

import {
  ShieldCheck,
  CheckCircle2,
  Circle,
  LoaderCircle,
  AlertCircle,
  ArrowLeft,
  RefreshCw,
  Info,
} from 'lucide-react'

import useAudit from '../hooks/useAudit.js'

import auditService from '../services/auditService.js'

import {
  createAuditPayload,
  validateQuestionnaire,
} from '../utils/questionnaireValidation.js'

// Share an in-flight request across effect re-runs,
// including React StrictMode development checks.
let activeAuditRequest = null

function requestAudit(payload) {
  const requestKey = JSON.stringify(payload)

  if (activeAuditRequest?.key === requestKey) {
    return activeAuditRequest.promise
  }

  const promise = Promise.resolve()
    .then(() => auditService.createAudit(payload))
    .finally(() => {
      if (activeAuditRequest?.promise === promise) {
        activeAuditRequest = null
      }
    })

  activeAuditRequest = {
    key: requestKey,
    promise,
  }

  return promise
}

function getErrorMessage(error) {
  switch (error?.code) {
    case 'NETWORK_ERROR':
      return 'Unable to connect to the analysis service. Check your internet connection and try again.'

    case 'REQUEST_TIMEOUT':
    case 'ANALYSIS_TIMEOUT':
      return 'The analysis request timed out. The server may still be processing it.'

    case 'RATE_LIMIT_EXCEEDED':
      return 'Too many requests. Please wait a moment before trying again.'

    case 'SERVICE_UNAVAILABLE':
      return 'The analysis service is temporarily unavailable.'

    case 'AI_ANALYSIS_FAILED':
    case 'INVALID_AI_RESPONSE':
      return 'The AI service could not produce a valid safety report.'

    case 'IMAGE_NOT_FOUND':
      return 'The uploaded image is no longer available. Please upload it again.'

    case 'INVALID_REQUEST':
      return 'Some submitted safety details are invalid. Review your questionnaire.'

    default:
      return 'Unable to complete the safety analysis. Please review your details or try again.'
  }
}

function validateAuditResponse(response) {
  const supportedRisks = [
  'critical',
  'high',
  'medium',
  'low',
  'undetermined',
  'no_hazards_detected',
]

  if (
    response?.status !== 'success' ||
    typeof response.audit_id !== 'string' ||
    !response.audit_id.trim() ||
    !supportedRisks.includes(response.overall_risk) ||
    !Array.isArray(response.hazards) ||
    !Array.isArray(response.clarification_questions) ||
    !response.summary ||
    typeof response.summary !== 'object'
  ) {
    throw new Error(
      'Invalid audit response received.'
    )
  }

  return response
}

const analysisSteps = [
  'Room image received',
  'Safety details validated',
  'Processing safety assessment',
  'Preparing your safety report',
]

export default function AnalyzingPage() {
  const navigate = useNavigate()

  const {
    auditState,
    setAuditResult,
    setLoading,
    setError,
    clearError,
  } = useAudit()

  const {
    imageFile,
    uploadId,
    objectKey,
    questionnaire,
    currentAudit,
  } = auditState

  const [attempt, setAttempt] = useState(0)
  const [analysisError, setAnalysisError] =
    useState(null)

  const [phase, setPhase] =
    useState('processing')

  const isMockMode = auditService.isMockMode()

  const actionsRef = useRef({
    setAuditResult,
    setLoading,
    setError,
    clearError,
  })

  useEffect(() => {
    actionsRef.current = {
      setAuditResult,
      setLoading,
      setError,
      clearError,
    }
  }, [
    setAuditResult,
    setLoading,
    setError,
    clearError,
  ])

  useEffect(() => {
    if (!imageFile || !uploadId || !objectKey) {
      navigate('/audit', { replace: true })
      return
    }

    const validation =
      validateQuestionnaire(questionnaire)

    if (!validation.valid) {
      navigate('/audit/details', {
        replace: true,
      })
      return
    }

    // Do not create another audit when a valid
    // report already exists for this session.
    if (currentAudit?.audit_id) {
      navigate('/audit/results', {
        replace: true,
      })
      return
    }

    let cancelled = false

    const runAnalysis = async () => {
      const actions = actionsRef.current

      actions.setLoading(true)
      actions.clearError()

      try {
        const payload = createAuditPayload(
          objectKey,
          questionnaire
        )

        const response = await requestAudit(
          payload
        )

        if (cancelled) return

        const report =
          validateAuditResponse(response)

        if (report.object_key !== objectKey) {
          throw new Error(
            'Audit image reference mismatch.'
          )
        }

        setPhase('completed')

        actionsRef.current.setAuditResult(
          report
        )

        actionsRef.current.setLoading(false)

        navigate('/audit/results', {
          replace: true,
        })
      } catch (error) {
        if (cancelled) return

        const message = getErrorMessage(error)

        setAnalysisError({
          message,
          code: error?.code || 'UNKNOWN_ERROR',
          retryable: error?.retryable !== false,
        })

        setPhase('failed')

        actionsRef.current.setError(message)
        actionsRef.current.setLoading(false)
      }
    }

    runAnalysis()

    return () => {
      cancelled = true
      actionsRef.current.setLoading(false)
    }
  }, [
    imageFile,
    uploadId,
    objectKey,
    questionnaire,
    currentAudit,
    attempt,
    navigate,
  ])

  const handleRetry = () => {
    setAnalysisError(null)
    setPhase('processing')
    setAttempt((previous) => previous + 1)
  }

  const handleBack = () => {
    actionsRef.current.clearError()
    actionsRef.current.setLoading(false)

    navigate('/audit/details', {
      replace: true,
    })
  }

  const handleUploadAgain = () => {
    actionsRef.current.clearError()
    actionsRef.current.setLoading(false)

    navigate('/audit', {
      replace: true,
    })
  }

  const hasFailed = phase === 'failed'

  return (
    <div className="
      mx-auto w-full max-w-3xl
      min-w-0 space-y-5
    ">
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-6 shadow-sm
        sm:p-10
      ">

        {/* Main analysis status */}
        <div
          role={hasFailed ? 'alert' : 'status'}
          className="text-center"
        >
          <div className="
            relative mx-auto mb-6 flex
            h-24 w-24 items-center
            justify-center rounded-full
            bg-orange-50
          ">
            {!hasFailed && (
              <div className="
                absolute inset-0 rounded-full
                border-4 border-orange-100
                border-t-orange-500
                motion-safe:animate-spin
              " />
            )}

            {hasFailed ? (
              <AlertCircle
                className="h-11 w-11 text-red-500"
                aria-hidden="true"
              />
            ) : (
              <ShieldCheck
                className="h-11 w-11 text-orange-600"
                aria-hidden="true"
              />
            )}
          </div>

          <h2 className="
            text-2xl font-bold text-slate-900
            sm:text-3xl
          ">
            {hasFailed
              ? 'Analysis could not be completed'
              : 'Analyzing your room'}
          </h2>

          <p className="
            mx-auto mt-3 max-w-lg text-sm
            leading-relaxed text-slate-500
          ">
            {hasFailed
              ? 'Your uploaded image and questionnaire answers have been preserved.'
              : isMockMode
                ? 'Preparing your demonstration safety report.'
                : 'Processing your room image and reported safety information.'}
          </p>
        </div>

        {/* Indeterminate progress */}
        {!hasFailed && (
          <div
            role="progressbar"
            aria-label="Safety analysis in progress"
            className="
              relative mt-8 h-2
              overflow-hidden rounded-full
              bg-slate-100
            "
          >
            <div className="
              h-full w-2/5 rounded-full
              bg-orange-500
              motion-safe:animate-pulse
            " />
          </div>
        )}

        {/* Workflow stages */}
        <div className="
          mt-8 space-y-4 rounded-2xl
          border border-slate-200
          bg-slate-50 p-5 sm:p-6
        ">
          {analysisSteps.map((step, index) => {
            const completed =
              index < 2 || phase === 'completed'

            const active =
              index === 2 &&
              phase === 'processing'

            return (
              <div
                key={step}
                className="flex items-center gap-3"
              >
                {completed ? (
                  <CheckCircle2
                    className="
                      h-5 w-5 shrink-0
                      text-green-600
                    "
                    aria-hidden="true"
                  />
                ) : active ? (
                  <LoaderCircle
                    className="
                      h-5 w-5 shrink-0
                      text-orange-600
                      motion-safe:animate-spin
                    "
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="
                      h-5 w-5 shrink-0
                      text-slate-300
                    "
                    aria-hidden="true"
                  />
                )}

                <span className={`
                  text-sm
                  ${completed
                    ? 'text-slate-700'
                    : active
                      ? 'font-semibold text-orange-700'
                      : 'text-slate-400'}
                `}>
                  {step}
                </span>
              </div>
            )
          })}
        </div>

        {/* Error handling */}
        {hasFailed && analysisError && (
          <div className="
            mt-6 rounded-xl border
            border-red-200 bg-red-50 p-4
          ">
            <p className="
              text-sm font-semibold text-red-800
            ">
              Safety analysis unavailable
            </p>

            <p className="
              mt-2 text-sm leading-relaxed
              text-red-700
            ">
              {analysisError.message}
            </p>
          </div>
        )}

        {/* Mock mode disclosure */}
        {isMockMode && (
          <div className="
            mt-6 flex items-start gap-3
            rounded-xl border border-orange-200
            bg-orange-50 p-4
          ">
            <Info
              className="
                mt-0.5 h-5 w-5 shrink-0
                text-orange-600
              "
              aria-hidden="true"
            />

            <p className="
              text-xs leading-relaxed
              text-orange-800
            ">
              Demonstration mode — sample results
              are being prepared. No actual AI
              safety assessment is performed.
            </p>
          </div>
        )}

        {/* Recovery actions */}
        {hasFailed ? (
          <div className="
            mt-8 flex flex-col gap-3
            sm:flex-row sm:justify-center
          ">
            <button
              type="button"
              onClick={handleBack}
              className="
                inline-flex items-center
                justify-center gap-2
                rounded-xl border border-slate-300
                bg-white px-5 py-3
                text-sm font-semibold
                text-slate-700 hover:bg-slate-50
              "
            >
              <ArrowLeft className="h-4 w-4" />
              Review Details
            </button>

            {analysisError?.code ===
            'IMAGE_NOT_FOUND' ? (
              <button
                type="button"
                onClick={handleUploadAgain}
                className="
                  rounded-xl bg-orange-600
                  px-5 py-3 text-sm font-semibold
                  text-white hover:bg-orange-700
                "
              >
                Return to Upload
              </button>
            ) : analysisError?.retryable && (
              <button
                type="button"
                onClick={handleRetry}
                className="
                  inline-flex items-center
                  justify-center gap-2
                  rounded-xl bg-orange-600
                  px-5 py-3 text-sm font-semibold
                  text-white hover:bg-orange-700
                "
              >
                <RefreshCw className="h-4 w-4" />
                Retry Analysis
              </button>
            )}
          </div>
        ) : (
          <p className="
            mt-6 text-center text-xs
            leading-relaxed text-slate-500
          ">
            Please keep this page open while
            your assessment is being prepared.
          </p>
        )}
      </section>

      <p className="
        px-4 text-center text-xs
        leading-relaxed text-slate-500
      ">
        HeatSafe identifies potential hazards.
        It does not certify that a room is safe
        or replace a professional inspection.
      </p>
    </div>
  )
}
