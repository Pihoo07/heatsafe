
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

const inputClass = `
  w-full rounded-xl border border-slate-300
  bg-white px-4 py-3 text-sm text-slate-800
  outline-none focus:border-orange-500
  focus:ring-2 focus:ring-orange-100
  disabled:bg-slate-100
`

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

  const options = question.options || []

  const renderOption = (
    option,
    selected,
    type,
    handleChange
  ) => (
    <label
      key={String(option.value)}
      className={`
        flex cursor-pointer items-center gap-3
        rounded-xl border p-4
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
        type={type}
        name={question.question_id}
        checked={selected}
        onChange={handleChange}
        disabled={disabled}
        className="h-4 w-4 shrink-0 accent-orange-600"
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

  const renderAnswerInput = () => {
    switch (question.answer_type) {
      case 'single_choice':
        return (
          <div className="space-y-2">
            {options.map((option) =>
              renderOption(
                option,
                value === option.value,
                'radio',
                () => onChange(option.value)
              )
            )}
          </div>
        )

      case 'multiple_choice':
        return (
          <div className="space-y-2">
            {options.map((option) => {
              const selectedValues =
                Array.isArray(value) ? value : []

              const selected =
                selectedValues.includes(option.value)

              return renderOption(
                option,
                selected,
                'checkbox',
                () => {
                  onChange(
                    selected
                      ? selectedValues.filter(
                          (item) => item !== option.value
                        )
                      : [...selectedValues, option.value]
                  )
                }
              )
            })}
          </div>
        )

      case 'boolean':
        return (
          <div className="space-y-2">
            {[
              { value: true, label: 'Yes' },
              { value: false, label: 'No' },
              { value: null, label: 'Not sure' },
            ].map((option) =>
              renderOption(
                option,
                value === option.value,
                'radio',
                () => onChange(option.value)
              )
            )}
          </div>
        )

      case 'number':
        return (
          <div className="space-y-3">
            <input
              type="number"
              step="any"
              aria-label="Numeric answer"
              placeholder="Enter a value"
              value={value ?? ''}
              disabled={disabled || value === null}
              className={inputClass}
              onChange={(event) => {
                const nextValue = event.target.value

                onChange(
                  nextValue === ''
                    ? undefined
                    : event.target.valueAsNumber
                )
              }}
            />

            <label className="
              flex items-center gap-2
              text-sm text-slate-600
            ">
              <input
                type="checkbox"
                checked={value === null}
                disabled={disabled}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? null
                      : undefined
                  )
                }
                className="accent-orange-600"
              />

              I do not know the value
            </label>
          </div>
        )

      case 'text':
        return (
          <textarea
            rows={4}
            aria-label="Written answer"
            placeholder="Describe what you know..."
            value={value ?? ''}
            disabled={disabled}
            className={inputClass}
            onChange={(event) =>
              onChange(event.target.value)
            }
          />
        )

      default:
        return (
          <p className="text-sm text-red-600">
            This question type is not supported.
          </p>
        )
    }
  }

  return (
    <fieldset className="
      min-w-0 rounded-2xl border
      border-slate-200 bg-white
      p-5 shadow-sm sm:p-6
    ">
      <legend className="sr-only">
        Question {index + 1}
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
              aria-label="Answered"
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
            : 'Required question'}
        </p>
      </div>

      <div className="mt-4">
        {renderAnswerInput()}
      </div>

      {question.required === false &&
        value !== undefined && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(undefined)}
            className="
              mt-3 text-xs font-medium
              text-orange-600
            "
          >
            Clear answer
          </button>
        )
      }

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
