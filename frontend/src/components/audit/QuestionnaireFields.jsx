
import { useId } from 'react'
import { AlertCircle } from 'lucide-react'

const baseInputStyles = `
  w-full min-w-0 rounded-xl border
  bg-white px-4 py-3 text-sm
  text-slate-800 outline-none
  transition-colors
  placeholder:text-slate-400
  focus:border-orange-500
  focus:ring-4 focus:ring-orange-100
  disabled:cursor-not-allowed
  disabled:bg-slate-100
`

function FieldError({ error, id }) {
  if (!error) return null

  return (
    <p
      id={id}
      className="mt-1 flex items-start gap-1.5 text-xs text-red-600"
    >
      <AlertCircle
        className="mt-0.5 h-3.5 w-3.5 shrink-0"
        aria-hidden="true"
      />
      <span>{error}</span>
    </p>
  )
}

export function FormSection({
  icon: Icon,
  title,
  description,
  children,
}) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-4 shadow-sm sm:p-6
      "
    >
      <header className="mb-6 flex items-start gap-3">
        {Icon && (
          <div className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-orange-100
            text-orange-600
          ">
            <Icon
              className="h-5 w-5"
              aria-hidden="true"
            />
          </div>
        )}

        <div className="min-w-0">
          <h2
            id={headingId}
            className="text-lg font-semibold text-slate-900"
          >
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-sm leading-relaxed text-slate-500">
              {description}
            </p>
          )}
        </div>
      </header>

      {children}
    </section>
  )
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  required = false,
  disabled = false,
  error,
  hint,
}) {
  const id = useId()

  const borderStyles = error
    ? 'border-red-400'
    : 'border-slate-300'

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-slate-700"
      >
        {label}
        {required && (
          <span className="ml-1 text-orange-600">*</span>
        )}
      </label>

      <select
        id={id}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        className={`${baseInputStyles} ${borderStyles}`}
      >
        <option value="" disabled>
          {placeholder}
        </option>

        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>

      {hint && (
        <p
          id={`${id}-hint`}
          className="mt-1 text-xs text-slate-500"
        >
          {hint}
        </p>
      )}

      <FieldError error={error} id={`${id}-error`} />
    </div>
  )
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  disabled = false,
  error,
  hint,
}) {
  const id = useId()

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-slate-700"
      >
        {label}
        {required && (
          <span className="ml-1 text-orange-600">*</span>
        )}
      </label>

      <input
        id={id}
        type="text"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        className={`
          ${baseInputStyles}
          ${error ? 'border-red-400' : 'border-slate-300'}
        `}
      />

      {hint && (
        <p
          id={`${id}-hint`}
          className="mt-1 text-xs text-slate-500"
        >
          {hint}
        </p>
      )}

      <FieldError error={error} id={`${id}-error`} />
    </div>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  placeholder,
  min = 0,
  step = 'any',
  required = false,
  disabled = false,
  error,
  hint,
}) {
  const id = useId()

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-slate-700"
      >
        {label}
        {required && (
          <span className="ml-1 text-orange-600">*</span>
        )}
      </label>

      <input
        id={id}
        type="number"
        value={value ?? ''}
        min={min}
        step={step}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        onChange={(event) => {
          const rawValue = event.target.value

          onChange(
            rawValue === ''
              ? null
              : Number(rawValue)
          )
        }}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        className={`
          ${baseInputStyles}
          ${error ? 'border-red-400' : 'border-slate-300'}
        `}
      />

      {hint && (
        <p
          id={`${id}-hint`}
          className="mt-1 text-xs text-slate-500"
        >
          {hint}
        </p>
      )}

      <FieldError error={error} id={`${id}-error`} />
    </div>
  )
}

export function BooleanField({
  label,
  value,
  onChange,
  disabled = false,
  error,
}) {
  const id = useId()

  const options = [
    { value: true, label: 'Yes' },
    { value: false, label: 'No' },
    { value: null, label: 'Not sure' },
  ]

  return (
    <fieldset
      disabled={disabled}
      className="min-w-0"
      aria-describedby={
        error ? `${id}-error` : undefined
      }
    >
      <legend className="mb-3 text-sm font-semibold text-slate-700">
        {label}
      </legend>

      <div className="grid grid-cols-3 gap-2">
        {options.map((option) => {
          const selected = value === option.value

          return (
            <label
              key={option.label}
              className={`
                relative flex min-w-0
                cursor-pointer items-center
                justify-center rounded-xl
                border px-2 py-3
                text-center text-xs
                font-medium transition-colors
                sm:text-sm
                focus-within:ring-4
                focus-within:ring-orange-100
                ${selected
                  ? 'border-orange-500 bg-orange-50 text-orange-700'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }
                ${disabled ? 'cursor-not-allowed opacity-60' : ''}
              `}
            >
              <input
                type="radio"
                name={id}
                value={String(option.value)}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />

              {option.label}
            </label>
          )
        })}
      </div>

      <FieldError error={error} id={`${id}-error`} />
    </fieldset>
  )
}
