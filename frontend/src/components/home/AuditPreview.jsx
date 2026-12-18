
import {
  ShieldCheck,
  ScanLine,
  AlertTriangle,
  Zap,
  Wind,
  CheckCircle2,
} from 'lucide-react'

const observations = [
  {
    icon: AlertTriangle,
    title: 'Heating proximity',
    description: 'Potential nearby combustible materials',
    color: 'text-orange-400',
    background: 'bg-orange-500/10',
  },
  {
    icon: Zap,
    title: 'Electrical load',
    description: 'Device and connection details required',
    color: 'text-yellow-400',
    background: 'bg-yellow-500/10',
  },
  {
    icon: Wind,
    title: 'Ventilation',
    description: 'Requires user verification',
    color: 'text-sky-400',
    background: 'bg-sky-500/10',
  },
]

function AuditPreview() {
  return (
    <div className="relative mx-auto w-full max-w-xl">
      <div
        aria-hidden="true"
        className="absolute -inset-6 rounded-full bg-orange-500/10 blur-3xl"
      />

      <div className="relative overflow-hidden rounded-3xl border border-slate-700 bg-slate-800/90 shadow-2xl">

        {/* Preview header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-orange-500/10 p-3">
              <ScanLine className="h-6 w-6 text-orange-400" />
            </div>

            <div>
              <h3 className="font-semibold text-white">
                Room Safety Analysis
              </h3>
              <p className="text-xs text-slate-400">
                HeatSafe audit workspace
              </p>
            </div>
          </div>

          <span className="rounded-full border border-slate-600 bg-slate-700 px-3 py-1 text-xs text-slate-300">
            Demo preview
          </span>
        </div>

        {/* Illustrative scan area */}
        <div className="p-5">
          <div className="relative flex min-h-52 flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">

            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(#475569 1px, transparent 1px), linear-gradient(90deg, #475569 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />

            <div className="absolute left-5 top-5 h-8 w-8 rounded-tl-lg border-l-2 border-t-2 border-orange-500" />
            <div className="absolute right-5 top-5 h-8 w-8 rounded-tr-lg border-r-2 border-t-2 border-orange-500" />
            <div className="absolute bottom-5 left-5 h-8 w-8 rounded-bl-lg border-b-2 border-l-2 border-orange-500" />
            <div className="absolute bottom-5 right-5 h-8 w-8 rounded-br-lg border-b-2 border-r-2 border-orange-500" />

            <div className="relative flex flex-col items-center px-6 text-center">
              <ShieldCheck className="mb-4 h-16 w-16 text-orange-400" />

              <p className="font-semibold text-white">
                Intelligent Safety Assessment
              </p>

              <p className="mt-2 text-sm text-slate-400">
                Visual analysis and safety-focused guidance
              </p>
            </div>
          </div>
        </div>

        {/* Example observations */}
        <div className="space-y-3 px-5 pb-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Example assessment areas
          </p>

          {observations.map((item) => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/60 p-3"
              >
                <div className={`rounded-lg p-3 ${item.background}`}>
                  <Icon className={`h-5 w-5 ${item.color}`} />
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-white">
                    {item.title}
                  </h4>

                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {item.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {/* Preview footer */}
        <div className="flex items-center gap-2 border-t border-slate-700 bg-slate-900/50 px-5 py-4">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-orange-400" />

          <p className="text-xs text-slate-400">
            Illustrative preview — not an actual safety assessment.
          </p>
        </div>
      </div>
    </div>
  )
}

export default AuditPreview
