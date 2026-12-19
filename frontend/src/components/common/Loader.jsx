
import { LoaderCircle } from 'lucide-react'

function Loader({
  title = 'Processing your request',
  message = 'Please wait a moment.',
  dark = false,
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-4 px-6 py-12 text-center"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/10">
        <LoaderCircle
          size={34}
          className="animate-spin text-heat"
          aria-hidden="true"
        />
      </div>

      <h3
        className={`font-heading text-xl font-bold ${
          dark ? 'text-white' : 'text-midnight'
        }`}
      >
        {title}
      </h3>

      <p
        className={`max-w-sm text-sm leading-relaxed ${
          dark ? 'text-slate-400' : 'text-slate-600'
        }`}
      >
        {message}
      </p>
    </div>
  )
}

export default Loader
