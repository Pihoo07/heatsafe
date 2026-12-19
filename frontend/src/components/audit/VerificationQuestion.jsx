import {
  HelpCircle,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'

import {
  SeverityBadge,
} from './AuditRiskSummary.jsx'

import {
  isValidVerificationAnswer,
} from '../../utils/verificationValidation.js'

export default function VerificationQuestion({
  question,
  hazard,
  index,
  value,
  onChange,
  error,
  disabled = false,
}) {
  const answered = isValidVerificationAnswer(
    question,
    value
  )

  const options = Array.isArray(question.options)
    ? question.options
    : []

  const isSupported =
    question.answer_type === 'single_choice'

  return (
    <fieldset className="
      min-w-0 rounded-2xl border
      border-slate-200 bg-white
      p-5 shadow-sm sm:p-6
    ">
      <legend className="sr-only">
        Question {index + 1}: {question.question}
      </legend>

      <header className="
        flex flex-wrap items-center
        justify-between gap-3
      ">
        <div className="flex items-center gap-2">
          <HelpCircle
            className="h-5 w-5 text-orange-600"
          />

          <span className="
            text-xs font-semibold uppercase
            tracking-wider text-slate-500
          ">
            Question {index + 1}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {answered && (
            <CheckCircle2
              className="h-5 w-5 text-green-600"
              aria-label="Answer selected"
            />
          )}

          {hazard && (
            <SeverityBadge
              severity={hazard.severity}
            />
          )}
        </div>
      </header>

      {hazard && (
        <div className="
          mt-4 rounded-xl bg-slate-50 p-4
        ">
          <p className="text-xs text-slate-500">
            Related hazard
          </p>

          <h3 className="
            mt-1 font-semibold text-slate-900
          ">
            {hazard.title}
          </h3>

          <p className="
            mt-2 text-xs leading-relaxed
            text-slate-600
          ">
            {hazard.description}
          </p>
        </div>
      )}

      <div className="mt-5">
        <h3 className="
          text-base font-semibold
          leading-relaxed text-slate-900
        ">
          {question.question}
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          {question.required === false
            ? 'Optional question'
            : 'Required for completing verification. You may answer it later.'}
        </p>
      </div>

      <div className="mt-4">
        {isSupported ? (
          <div className="space-y-2">
            {options.map((option) => {
              const selected =
                value === option.value

              return (
                <label
                  key={String(option.value)}
                  className={`
                    flex cursor-pointer items-center
                    gap-3 rounded-xl border p-4
                    transition-colors
                    ${selected
                      ? 'border-orange-500 bg-orange-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'}
                    ${disabled
                      ? 'cursor-not-allowed opacity-60'
                      : ''}
                  `}
                >
                  <input
                    type="radio"
                    name={question.question_id}
                    value={option.value}
                    checked={selected}
                    onChange={() =>
                      onChange(option.value)
                    }
                    disabled={disabled}
                    className="
                      h-4 w-4 shrink-0
                      accent-orange-600
                    "
                  />

                  <span className={`
                    text-sm
                    ${selected
                      ? 'font-medium text-orange-800'
                      : 'text-slate-700'}
                  `}>
                    {option.label}
                  </span>
                </label>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-red-600">
            This question type is not supported.
          </p>
        )}
      </div>

      {value === 'unknown' && answered && (
        <div className="
          mt-3 flex items-start gap-2
          rounded-lg bg-amber-50 p-3
          text-xs leading-relaxed text-amber-800
        ">
          <AlertCircle
            className="h-4 w-4 shrink-0"
          />

          <p>
            It is okay to be unsure. This finding
            will remain pending after submission.
          </p>
        </div>
      )}

      {value === 'no' && answered && (
        <div className="
          mt-3 flex items-start gap-2
          rounded-lg bg-slate-50 p-3
          text-xs leading-relaxed text-slate-600
        ">
          <AlertCircle
            className="h-4 w-4 shrink-0"
          />

          <p>
            Disputing a finding does not establish
            that the hazard has been resolved.
          </p>
        </div>
      )}

      {value !== undefined && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(undefined)}
          className="
            mt-3 text-xs font-medium
            text-orange-600 hover:text-orange-700
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          Clear answer
        </button>
      )}

      {error && (
        <div
          role="alert"
          className="
            mt-4 flex items-center gap-2
            text-sm text-red-600
          "
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
    </fieldset>
  )
}
