
import {
  useEffect,
  useRef,
  useState,
} from 'react'

import { useNavigate } from 'react-router-dom'

import {
  RefreshCw,
  Camera,
  ClipboardList,
  ListChecks,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  ShieldAlert,
  Info,
} from 'lucide-react'

import useAudit from '../hooks/useAudit.js'
import auditService from '../services/auditService.js'

import ImageDropzone from
  '../components/audit/ImageDropzone.jsx'

import ImagePreview from
  '../components/audit/ImagePreview.jsx'

import UploadProgress from
  '../components/audit/UploadProgress.jsx'

import QuestionnaireForm from
  '../components/audit/QuestionnaireForm.jsx'

import {
  SeverityBadge,
} from '../components/audit/AuditRiskSummary.jsx'

import {
  validateRoomImage,
  createUploadMetadata,
} from '../utils/fileValidation.js'

import {
  validateQuestionnaire,
} from '../utils/questionnaireValidation.js'

import {
  createReassessmentPayload,
  validateReassessmentResponse,
  validateReassessedAudit,
} from '../utils/reassessmentValidation.js'

export default function ReassessmentPage() {
  const navigate = useNavigate()

  const {
    auditState,
    setReassessmentImageFile,
    setReassessmentObjectKey,
    setReassessmentQuestionnaire,
    setReassessmentResult,
    setReassessedAudit,
  } = useAudit()

  const report = auditState.currentAudit

  const correctiveActions =
    auditState.correctiveActions || []

  const isMockMode =
    auditService.isMockMode() ||
    report?.is_mock === true

  const [file, setFile] = useState(
    auditState.reassessmentImageFile || null
  )

  const [questionnaire, setQuestionnaire] =
    useState(() =>
      structuredClone(
        auditState.reassessmentQuestionnaire ||
        auditState.questionnaire
      )
    )

  const [dimensions, setDimensions] = useState(null)
  const [previewError, setPreviewError] = useState(false)
  const [isValidating, setIsValidating] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const [error, setError] = useState(null)
  const [imageError, setImageError] = useState(null)

  const [stage, setStage] = useState('idle')
  const [uploadProgress, setUploadProgress] = useState(0)

  const mountedRef = useRef(false)
  const submissionLockRef = useRef(false)
  const validationLockRef = useRef(false)

  const uploadKeyRef = useRef(
    auditState.reassessmentObjectKey || null
  )

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  // Restore image dimensions when returning
  // to a previously selected image.
  useEffect(() => {
    if (!file) return

    let cancelled = false

    validateRoomImage(file).then((result) => {
      if (!cancelled && result.valid) {
        setDimensions({
          width: result.width,
          height: result.height,
        })
      }
    })

    return () => {
      cancelled = true
    }
  }, [file])

  const validation =
    validateQuestionnaire(questionnaire)

  const busy = isSubmitting || isValidating

  // Validate updated image selection.
  const handleFileSelect = async (selectedFile) => {
    if (
      submissionLockRef.current ||
      validationLockRef.current
    ) {
      return
    }

    validationLockRef.current = true

    setIsValidating(true)
    setImageError(null)

    try {
      const result =
        await validateRoomImage(selectedFile)

      if (!mountedRef.current) return

      if (!result.valid) {
        setImageError(result.message)
        return
      }

      if (
        !isMockMode &&
        selectedFile === auditState.imageFile
      ) {
        setImageError(
          'Please select an updated room photograph.'
        )
        return
      }

      setFile(selectedFile)

      setDimensions({
        width: result.width,
        height: result.height,
      })

      setPreviewError(false)
      setError(null)

      uploadKeyRef.current = null

      setReassessmentImageFile(selectedFile)
      setReassessmentObjectKey(null)

      setStage('idle')
      setUploadProgress(0)
    } catch {
      if (mountedRef.current) {
        setImageError(
          'Unable to read the selected image.'
        )
      }
    } finally {
      validationLockRef.current = false

      if (mountedRef.current) {
        setIsValidating(false)
      }
    }
  }

  // Remove selected reassessment image.
  const handleRemoveImage = () => {
    if (busy) return

    setFile(null)
    setDimensions(null)
    setPreviewError(false)
    setImageError(null)
    setError(null)

    uploadKeyRef.current = null

    setReassessmentImageFile(null)
    setReassessmentObjectKey(null)

    setStage('idle')
    setUploadProgress(0)
  }

  // Preserve the original questionnaire.
  const handleQuestionnaireChange = (nextValue) => {
    if (submissionLockRef.current) return

    setQuestionnaire(nextValue)
    setReassessmentQuestionnaire(nextValue)
    setError(null)
  }

  const handleBack = () => {
    if (busy) return

    navigate('/audit/actions')
  }

  // Main reassessment submission workflow.
  const handleSubmit = async (event) => {
    event.preventDefault()

    if (
      submissionLockRef.current ||
      validationLockRef.current ||
      !report
    ) {
      return
    }

    setSubmitted(true)
    setError(null)
    setImageError(null)

    if (!file || previewError) {
      setImageError(
        'Please select a readable updated room image.'
      )

      window.scrollTo({
        top: 0,
        behavior: 'smooth',
      })

      return
    }

    if (!validation.valid) {
      setError(
        'Please correct the highlighted safety details.'
      )

      return
    }

    // Reuse an existing comparison instead
    // of submitting the same reassessment again.
    if (auditState.reassessmentResult) {
      navigate('/audit/comparison')
      return
    }

    submissionLockRef.current = true
    setIsSubmitting(true)

    try {
      let objectKey = uploadKeyRef.current

      // STEP 1: Request an upload URL.
      if (!objectKey) {
        setStage('requesting_url')
        setUploadProgress(0)

        const metadata =
          createUploadMetadata(file)

        const uploadData =
          await auditService.getUploadUrl(metadata)

        if (!mountedRef.current) return

        // CORRECTED:
        // The upload URL API does not return
        // a status: 'success' field.
        // Validate the actual contract fields.
        if (
          !uploadData ||
          typeof uploadData.upload_id !== 'string' ||
          !uploadData.upload_id.trim() ||
          typeof uploadData.upload_url !== 'string' ||
          !uploadData.upload_url.trim() ||
          typeof uploadData.object_key !== 'string' ||
          !uploadData.object_key.trim() ||
          uploadData.upload_method !== 'PUT' ||
          uploadData.object_key === report.object_key
        ) {
          throw new Error(
            'Invalid reassessment upload response.'
          )
        }

        // STEP 2: Upload the updated image.
        setStage('uploading')

        const uploadResult =
          await auditService.uploadImage(
            uploadData,
            file,
            (progress) => {
              if (mountedRef.current) {
                setUploadProgress(
                  Math.min(99, progress)
                )
              }
            }
          )

        if (!mountedRef.current) return

        if (
          uploadResult?.status !== 'success' ||
          uploadResult.object_key !==
            uploadData.object_key
        ) {
          throw new Error(
            'The updated image upload failed.'
          )
        }

        objectKey = uploadData.object_key

        uploadKeyRef.current = objectKey

        setReassessmentObjectKey(objectKey)

        setUploadProgress(100)
        setStage('completed')
      }

      // STEP 3: Save updated questionnaire.
      setReassessmentQuestionnaire(
        structuredClone(questionnaire)
      )

      // STEP 4: Prepare reassessment payload.
      const payload = createReassessmentPayload({
        report,
        objectKey,
        questionnaire,
        correctiveActions,
      })

      setStage('analyzing')

      // STEP 5: Submit reassessment request.
      const response =
        await auditService.reassessAudit(payload)

      if (!mountedRef.current) return

      const result =
        validateReassessmentResponse(
          response,
          report,
          objectKey
        )

      // Preserve comparison independently
      // of the full updated audit report.
      setReassessmentResult(result)

      setStage('retrieving')

      // STEP 6: Retrieve updated audit.
      try {
        const updatedReport =
          await auditService.getAudit(
            result.new_audit_id
          )

        if (!mountedRef.current) return

        const validatedReport =
          validateReassessedAudit(
            updatedReport,
            result
          )

        setReassessedAudit(validatedReport)
      } catch (retrievalFailure) {
        if (!mountedRef.current) return

        if (import.meta.env.DEV) {
          console.warn(
            'Updated audit retrieval failed:',
            retrievalFailure?.code ||
              'REPORT_UNAVAILABLE'
          )
        }

        // The mock fixtures do not include
        // the complete updated audit report.
        // Keep the valid comparison available.
        setReassessedAudit(null)
      }

      if (!mountedRef.current) return

      setStage('finished')

      // STEP 7: Navigate to comparison.
      navigate('/audit/comparison', {
        replace: true,
      })
    } catch (failure) {
      // Development-only diagnostic logging.
      // Do not log API payloads or presigned URLs.
      if (import.meta.env.DEV) {
        console.error(
          'Reassessment failed:',
          failure?.code ||
            (
              failure instanceof Error &&
              !failure.config
                ? failure.message
                : 'UNKNOWN_ERROR'
            )
        )
      }

      if (!mountedRef.current) return

      setStage('failed')

      switch (failure?.code) {
        case 'NETWORK_ERROR':
          setError(
            'Unable to connect to the reassessment service. Your inputs have been preserved.'
          )
          break

        case 'REQUEST_TIMEOUT':
        case 'ANALYSIS_TIMEOUT':
          setError(
            'The request timed out. The server may still have processed it. Check the audit status before retrying.'
          )
          break

        case 'INVALID_REASSESSMENT':
          setError(
            'The reassessment request was rejected. Review the updated image and safety details.'
          )
          break

        case 'IMAGE_NOT_FOUND':
          uploadKeyRef.current = null
          setReassessmentObjectKey(null)

          setError(
            'The uploaded image could not be found. Submit again to request a fresh upload.'
          )
          break

        case 'RATE_LIMIT_EXCEEDED':
          setError(
            'Too many requests. Wait before trying again.'
          )
          break

        default:
          setError(
            'Unable to complete reassessment. Review your inputs and try again.'
          )
      }
    } finally {
      submissionLockRef.current = false

      if (mountedRef.current) {
        setIsSubmitting(false)
      }
    }
  }

  const stageMessages = {
    requesting_url: 'Preparing updated image upload...',
    uploading: 'Uploading updated room image...',
    completed: 'Updated image uploaded...',
    analyzing: 'Analyzing updated safety conditions...',
    retrieving: 'Retrieving updated audit report...',
    finished: 'Reassessment completed.',
  }

  if (!report) {
    return (
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-8 text-center
      ">
        <p className="text-slate-600">
          No previous audit is available.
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
            <RefreshCw className="h-7 w-7" />
          </div>

          <div>
            <h2 className="
              text-2xl font-bold text-slate-900
            ">
              Safety reassessment
            </h2>

            <p className="
              mt-2 text-sm leading-relaxed
              text-slate-500
            ">
              Upload an updated room image,
              review changed safety details
              and compare the new findings
              with your previous assessment.
            </p>
          </div>
        </div>
      </section>

      {/* Demonstration notice */}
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
            Demonstration reassessment uses
            predefined comparison results.
            The updated photograph and safety
            details are not analyzed by a live
            AI service in this mode.
          </p>
        </section>
      )}

      {/* Previous audit summary */}
      <div className="
        grid grid-cols-2 gap-3
        sm:grid-cols-3
      ">
        <div className="
          rounded-xl border border-slate-200
          bg-white p-4 shadow-sm
        ">
          <p className="text-xs text-slate-500">
            Previous risk level
          </p>

          <div className="mt-3">
            <SeverityBadge
              severity={report.overall_risk}
            />
          </div>
        </div>

        <div className="
          rounded-xl border border-slate-200
          bg-white p-4 shadow-sm
        ">
          <p className="text-xs text-slate-500">
            Previous findings
          </p>

          <p className="
            mt-2 text-2xl font-bold
            text-slate-900
          ">
            {report.hazards.length}
          </p>
        </div>

        <div className="
          col-span-2 rounded-xl border
          border-slate-200 bg-white
          p-4 shadow-sm sm:col-span-1
        ">
          <p className="text-xs text-slate-500">
            Corrective actions reported
          </p>

          <p className="
            mt-2 text-2xl font-bold
            text-green-600
          ">
            {correctiveActions.length}
          </p>
        </div>
      </div>

      {/* Submission error */}
      {error && (
        <section
          role="alert"
          className="
            flex items-start gap-3 rounded-xl
            border border-red-200 bg-red-50 p-4
            text-sm text-red-700
          "
        >
          <AlertCircle className="
            h-5 w-5 shrink-0
          " />

          {error}
        </section>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        aria-busy={busy}
        className="space-y-6"
      >

        {/* Updated image */}
        <section className="
          rounded-2xl border border-slate-200
          bg-white p-5 shadow-sm sm:p-6
        ">
          <div className="flex items-start gap-3">
            <div className="
              rounded-xl bg-orange-100
              p-3 text-orange-600
            ">
              <Camera className="h-6 w-6" />
            </div>

            <div>
              <h3 className="
                text-lg font-semibold
                text-slate-900
              ">
                1. Upload updated room image
              </h3>

              <p className="
                mt-1 text-sm leading-relaxed
                text-slate-500
              ">
                Use an updated photograph,
                preferably from a similar
                camera angle where safe.
              </p>
            </div>
          </div>

          <div className="
            mt-5 grid min-w-0 gap-5
            lg:grid-cols-[minmax(0,1fr)_280px]
          ">
            <div className="min-w-0 space-y-4">
              {file ? (
                <ImagePreview
                  file={file}
                  dimensions={dimensions}
                  onReplace={handleFileSelect}
                  onRemove={handleRemoveImage}
                  onPreviewError={() =>
                    setPreviewError(true)
                  }
                  previewError={previewError}
                  disabled={busy}
                />
              ) : (
                <ImageDropzone
                  onFileSelect={handleFileSelect}
                  onSelectionError={(message) =>
                    setImageError(
                      typeof message === 'string'
                        ? message
                        : message?.message ||
                          'Invalid image selection.'
                    )
                  }
                  disabled={busy}
                />
              )}

              {isValidating && (
                <div className="
                  flex items-center gap-2
                  text-sm text-orange-600
                ">
                  <LoaderCircle className="
                    h-4 w-4 animate-spin
                  " />

                  Checking image...
                </div>
              )}

              {imageError && (
                <p
                  role="alert"
                  className="
                    rounded-xl bg-red-50 p-3
                    text-sm text-red-700
                  "
                >
                  {imageError}
                </p>
              )}

              {[
                'requesting_url',
                'uploading',
                'completed',
              ].includes(stage) && (
                <UploadProgress
                  stage={stage}
                  progress={uploadProgress}
                  error={null}
                  isMockMode={isMockMode}
                />
              )}
            </div>

            {/* Photo guidelines */}
            <aside className="
              rounded-xl bg-slate-50 p-4
            ">
              <h4 className="
                text-sm font-semibold
                text-slate-900
              ">
                Updated photo guidelines
              </h4>

              <ul className="
                mt-3 list-disc space-y-3
                pl-4 text-xs leading-relaxed
                text-slate-600
              ">
                <li>
                  Show the updated heater
                  surroundings.
                </li>

                <li>
                  Include visible changes to
                  electrical connections.
                </li>

                <li>
                  Use adequate lighting.
                </li>

                <li>
                  Avoid including private
                  documents or personal details.
                </li>

                <li>
                  Never approach unsafe
                  equipment to take a photo.
                </li>
              </ul>
            </aside>
          </div>
        </section>

        {/* Prefilled questionnaire */}
        <section className="
          rounded-2xl border border-slate-200
          bg-white p-5 shadow-sm sm:p-6
        ">
          <div className="flex items-start gap-3">
            <div className="
              rounded-xl bg-orange-100
              p-3 text-orange-600
            ">
              <ClipboardList className="h-6 w-6" />
            </div>

            <div>
              <h3 className="
                text-lg font-semibold
                text-slate-900
              ">
                2. Review updated safety details
              </h3>

              <p className="
                mt-1 text-sm leading-relaxed
                text-slate-500
              ">
                Your previous answers have been
                copied. Update only information
                that has changed.
              </p>
            </div>
          </div>

          <div className="
            mt-5 flex items-start gap-3
            rounded-xl border border-green-200
            bg-green-50 p-4
          ">
            <CheckCircle2 className="
              h-5 w-5 shrink-0 text-green-600
            " />

            <p className="
              text-sm leading-relaxed
              text-green-800
            ">
              Previous questionnaire prefilled.
              The original assessment details
              will remain unchanged.
            </p>
          </div>

          <div className="mt-6">
            <QuestionnaireForm
              value={questionnaire}
              onChange={handleQuestionnaireChange}
              errors={
                submitted
                  ? validation.errors
                  : {}
              }
              disabled={busy}
            />
          </div>
        </section>

        {/* Recorded corrective actions */}
        <section className="
          rounded-2xl border border-slate-200
          bg-white p-5 shadow-sm sm:p-6
        ">
          <div className="flex items-start gap-3">
            <div className="
              rounded-xl bg-orange-100
              p-3 text-orange-600
            ">
              <ListChecks className="h-6 w-6" />
            </div>

            <div>
              <h3 className="
                text-lg font-semibold
                text-slate-900
              ">
                3. Recorded corrective actions
              </h3>

              <p className="
                mt-1 text-sm text-slate-500
              ">
                These records will accompany
                the reassessment request.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {correctiveActions.length > 0 ? (
              correctiveActions.map((action) => {
                const hazard = report.hazards.find(
                  (item) =>
                    item.hazard_id === action.hazard_id
                )

                return (
                  <div
                    key={action.hazard_id}
                    className="
                      rounded-xl border
                      border-slate-200
                      bg-slate-50 p-4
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
                        {hazard?.title ||
                          'Recorded action'}
                      </h4>

                      {hazard && (
                        <SeverityBadge
                          severity={hazard.severity}
                        />
                      )}
                    </div>

                    <p className="
                      mt-2 whitespace-pre-wrap
                      break-words text-sm
                      leading-relaxed
                      text-slate-600
                    ">
                      {action.action_taken}
                    </p>

                    <p className="
                      mt-2 text-xs text-green-700
                    ">
                      User reported
                    </p>
                  </div>
                )
              })
            ) : (
              <p className="
                rounded-xl bg-slate-50 p-4
                text-sm text-slate-600
              ">
                No corrective actions were
                recorded. Reassessment can
                still continue.
              </p>
            )}
          </div>
        </section>

        {/* Processing status */}
        {isSubmitting && (
          <section
            role="status"
            className="
              flex items-center gap-4
              rounded-2xl border
              border-orange-200 bg-orange-50 p-5
            "
          >
            <LoaderCircle className="
              h-8 w-8 shrink-0
              animate-spin text-orange-600
            " />

            <div>
              <p className="
                font-semibold text-orange-900
              ">
                {stageMessages[stage] ||
                  'Preparing reassessment...'}
              </p>

              <p className="
                mt-1 text-xs text-orange-700
              ">
                Please keep this page open.
              </p>
            </div>
          </section>
        )}

        {/* Navigation and submission */}
        <section className="
          rounded-2xl border border-slate-200
          bg-white p-5 shadow-sm
        ">
          <div className="
            mb-5 flex items-start gap-3
            rounded-xl border border-amber-200
            bg-amber-50 p-4
          ">
            <ShieldAlert className="
              h-5 w-5 shrink-0 text-amber-700
            " />

            <p className="
              text-sm leading-relaxed
              text-amber-800
            ">
              Reassessment evaluates updated
              evidence. Reported improvements
              do not automatically resolve
              hazards or certify room safety.
            </p>
          </div>

          {submitted && !validation.valid && (
            <p
              role="alert"
              className="
                mb-4 text-sm text-red-600
              "
            >
              Review the highlighted questionnaire
              fields before continuing.
            </p>
          )}

          <div className="
            flex flex-col gap-3
            sm:flex-row sm:justify-between
          ">
            <button
              type="button"
              disabled={busy}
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
              Back to Corrective Actions
            </button>

            <button
              type="submit"
              disabled={busy}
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

                  Reassessment in progress...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />

                  {auditState.reassessmentResult
                    ? 'View Comparison'
                    : 'Start Reassessment'}

                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </section>
      </form>
    </div>
  )
}
