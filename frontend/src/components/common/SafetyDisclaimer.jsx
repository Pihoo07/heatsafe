
import { Info } from 'lucide-react'

function SafetyDisclaimer({ dark = false }) {
  return (
    <aside
      className={`flex items-start gap-3 rounded-xl border p-4 ${
        dark
          ? 'border-slate-700 bg-slate-800/60 text-slate-300'
          : 'border-slate-200 bg-slate-50 text-slate-700'
      }`}
    >
      <Info
        size={20}
        className="mt-0.5 shrink-0 text-heat"
        aria-hidden="true"
      />

      <div>
        <h3 className="mb-1 text-sm font-semibold">
          Important safety information
        </h3>

        <p className="text-xs leading-relaxed">
          HeatSafe identifies potential hazards based on
          photographs and user-provided information.
          It cannot measure carbon monoxide levels,
          reliably determine exact physical distances,
          or certify that a room is safe.
          It does not replace professional safety inspections.
        </p>
      </div>
    </aside>
  )
}

export default SafetyDisclaimer
