
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Flame,
  Plug,
  Image as ImageIcon,
} from 'lucide-react'

import useAudit from '../hooks/useAudit.js'

import QuestionnaireForm from '../components/audit/QuestionnaireForm.jsx'

import {
  validateQuestionnaire,
} from '../utils/questionnaireValidation.js'

export default function QuestionnairePage() {
  const navigate = useNavigate()

  const {
    auditState,
    updateQuestionnaire,
  } = useAudit()

  const {
    questionnaire,
    imageFile,
    objectKey,
    uploadId,
  } = auditState

  const [submitted, setSubmitted] = useState(false)

  const validation =
    validateQuestionnaire(questionnaire)

  const errors = submitted
    ? validation.errors
    : {}

  const deviceCount =
    questionnaire.heating_devices.length

  const connectionCount =
    questionnaire.electrical.connections.length

  const hasUploadedImage = Boolean(
    imageFile && objectKey && uploadId
  )

  const handleQuestionnaireChange = (nextValue) => {
    updateQuestionnaire(nextValue)
  }

  const handleBack = () => {
    navigate('/audit')
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    setSubmitted(true)

    if (!hasUploadedImage) {
      navigate('/audit')
      return
    }

    if (!validation.valid) {
      window.scrollTo({
        top: 0,
        behavior: 'smooth',
      })

      return
    }

    navigate('/audit/analyzing')
  }

  return (
    <div className="min-w-0 space-y-6">

      {/* Page heading */}
      <section className="
        rounded-2xl border border-slate-200
        bg-white p-5 shadow-sm sm:p-7
      ">
        <div className="flex items-start gap-4">
          <div className="
            flex h-12 w-12 shrink-0
            items-center justify-center
            rounded-xl bg-orange-100
            text-orange-600
          ">
            <ClipboardList
              className="h-6 w-6"
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0">
            <h2 className="
              text-xl font-bold text-slate-900
              sm:text-2xl
            ">
              Tell us about your room
            </h2>

            <p className="
              mt-2 text-sm leading-relaxed
              text-slate-500
            ">
              Provide information about your heating
              devices, electrical connections and
              ventilation so HeatSafe can assess
              potential safety hazards.
            </p>
          </div>
        </div>
      </section>

      {/* Validation summary */}
      {submitted && !validation.valid && (
        <section
          role="alert"
          className="
            rounded-xl border border-red-200
            bg-red-50 p-4
          "
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="
                mt-0.5 h-5 w-5 shrink-0
                text-red-600
              "
              aria-hidden="true"
            />

            <div className="min-w-0">
              <h3 className="
                text-sm font-semibold
                text-red-800
              ">
                Please complete the required details
              </h3>

              <p className="
                mt-1 text-sm text-red-700
              ">
                Review the highlighted fields before
                starting your safety analysis.
              </p>

              <ul className="
                mt-3 list-disc space-y-1
                pl-5 text-xs text-red-700
              ">
                {Object.entries(
                  validation.errors
                ).map(([field, message]) => (
                  <li key={field}>{message}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="
          grid min-w-0 items-start gap-6
          lg:grid-cols-[minmax(0,1fr)_300px]
          xl:grid-cols-[minmax(0,1fr)_340px]
        "
      >

        {/* Main questionnaire */}
        <div className="min-w-0 space-y-6">
          <QuestionnaireForm
            value={questionnaire}
            onChange={handleQuestionnaireChange}
            errors={errors}
          />

          {/* Navigation */}
          <section className="
            rounded-2xl border border-slate-200
            bg-white p-4 shadow-sm sm:p-6
          ">
            <div className="
              flex flex-col gap-4
              sm:flex-row sm:items-center
              sm:justify-between
            ">
              <button
                type="button"
                onClick={handleBack}
                className="
                  inline-flex items-center
                  justify-center gap-2 rounded-xl
                  border border-slate-300
                  bg-white px-5 py-3
                  text-sm font-semibold
                  text-slate-700
                  transition-colors
                  hover:bg-slate-50
                  focus-visible:outline-none
                  focus-visible:ring-4
                  focus-visible:ring-slate-200
                "
              >
                <ArrowLeft
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                Back to Upload
              </button>

              <button
                type="submit"
                className="
                  inline-flex items-center
                  justify-center gap-2 rounded-xl
                  bg-orange-600 px-5 py-3
                  text-sm font-semibold text-white
                  shadow-sm transition-colors
                  hover:bg-orange-700
                  focus-visible:outline-none
                  focus-visible:ring-4
                  focus-visible:ring-orange-200
                "
              >
                Start Safety Analysis

                <ArrowRight
                  className="h-4 w-4"
                  aria-hidden="true"
                />
              </button>
            </div>

            <p className="
              mt-4 text-center text-xs
              leading-relaxed text-slate-500
            ">
              Your answers will be used together
              with your uploaded room image to
              identify potential safety hazards.
            </p>
          </section>
        </div>

        {/* Questionnaire sidebar */}
        <aside className="
          min-w-0 space-y-5
          lg:sticky lg:top-24
        ">

          {/* Uploaded image status */}
          <section className="
            rounded-2xl border border-slate-200
            bg-white p-5 shadow-sm
          ">
            <div className="
              mb-4 flex items-center gap-3
            ">
              <ImageIcon
                className="h-5 w-5 text-orange-600"
                aria-hidden="true"
              />

              <h3 className="
                font-semibold text-slate-900
              ">
                Room image
              </h3>
            </div>

            {hasUploadedImage ? (
              <div className="
                rounded-xl border border-green-200
                bg-green-50 p-3
              ">
                <div className="
                  flex items-center gap-2
                  text-green-700
                ">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />

                  <span className="
                    text-sm font-semibold
                  ">
                    Image ready
                  </span>
                </div>

                <p className="
                  mt-2 break-all text-xs
                  text-green-700
                ">
                  {imageFile.name}
                </p>
              </div>
            ) : (
              <p className="text-sm text-red-600">
                An uploaded room image is required.
              </p>
            )}

            <button
              type="button"
              onClick={handleBack}
              className="
                mt-4 text-sm font-semibold
                text-orange-600
                hover:text-orange-700
              "
            >
              Review uploaded image
            </button>
          </section>

          {/* Assessment summary */}
          <section className="
            rounded-2xl border border-slate-200
            bg-white p-5 shadow-sm
          ">
            <h3 className="
              mb-5 font-semibold text-slate-900
            ">
              Assessment summary
            </h3>

            <div className="space-y-3">
              <div className="
                flex items-center justify-between
                gap-3 rounded-xl bg-slate-50 p-3
              ">
                <div className="
                  flex items-center gap-2
                ">
                  <Flame
                    className="h-4 w-4 text-orange-600"
                    aria-hidden="true"
                  />

                  <span className="
                    text-sm text-slate-600
                  ">
                    Heater entries
                  </span>
                </div>

                <span className="
                  text-lg font-bold text-slate-900
                ">
                  {deviceCount}
                </span>
              </div>

              <div className="
                flex items-center justify-between
                gap-3 rounded-xl bg-slate-50 p-3
              ">
                <div className="
                  flex items-center gap-2
                ">
                  <Plug
                    className="h-4 w-4 text-orange-600"
                    aria-hidden="true"
                  />

                  <span className="
                    text-sm text-slate-600
                  ">
                    Connections
                  </span>
                </div>

                <span className="
                  text-lg font-bold text-slate-900
                ">
                  {connectionCount}
                </span>
              </div>
            </div>

            <div
              role="status"
              className={`
                mt-4 rounded-xl p-3 text-xs
                font-medium leading-relaxed
                ${validation.valid
                  ? 'bg-green-50 text-green-700'
                  : 'bg-orange-50 text-orange-700'
                }
              `}
            >
              {validation.valid
                ? 'Required details are ready for analysis.'
                : 'Complete the required questionnaire details.'}
            </div>
          </section>

          {/* Safety guidance */}
          <section className="
            rounded-2xl border border-orange-200
            bg-orange-50 p-5
          ">
            <div className="
              mb-3 flex items-center gap-2
            ">
              <ShieldCheck
                className="h-5 w-5 text-orange-600"
                aria-hidden="true"
              />

              <h3 className="
                font-semibold text-orange-900
              ">
                Safety first
              </h3>
            </div>

            <ul className="
              list-disc space-y-3 pl-4
              text-xs leading-relaxed
              text-orange-800
            ">
              <li>
                Never touch exposed wires or
                damaged electrical connections.
              </li>

              <li>
                Do not guess electrical ratings
                if you are unsure.
              </li>

              <li>
                Do not move or inspect hot
                heating equipment.
              </li>

              <li>
                If you notice smoke, sparks or
                immediate danger, move to safety
                and seek appropriate emergency
                assistance.
              </li>
            </ul>
          </section>

        </aside>
      </form>
    </div>
  )
}
