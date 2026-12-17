
import { ShieldCheck } from 'lucide-react'

function Logo({
  dark = false,
  showTagline = false,
  className = '',
}) {
  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>

      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/10">
        <ShieldCheck
          size={26}
          className="text-heat"
          aria-hidden="true"
        />
      </div>

      <div>
        <span
          className={`font-heading text-2xl font-extrabold tracking-tight ${
            dark ? 'text-white' : 'text-midnight'
          }`}
        >
          Heat<span className="text-heat">Safe</span>
        </span>

        {showTagline && (
          <p
            className={`text-xs ${
              dark ? 'text-slate-400' : 'text-slate-600'
            }`}
          >
            Detect. Correct. Protect.
          </p>
        )}
      </div>

    </div>
  )
}

export default Logo
