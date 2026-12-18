
import {
  ScanLine,
  Zap,
  Wind,
  ClipboardCheck,
  ListChecks,
  RefreshCw,
} from 'lucide-react'

const features = [
  {
    icon: ScanLine,
    title: 'AI Hazard Detection',
    description:
      'Identify potential visible heating hazards, nearby combustible materials and unsafe arrangements using room photographs.',
    color: 'bg-orange-100 text-orange-600',
  },
  {
    icon: Zap,
    title: 'Electrical Load Analysis',
    description:
      'Assess electrical loads using heating device power ratings and user-provided connection information.',
    color: 'bg-amber-100 text-amber-600',
  },
  {
    icon: Wind,
    title: 'Ventilation Assessment',
    description:
      'Review potential ventilation concerns using visible observations and additional information provided by the user.',
    color: 'bg-sky-100 text-sky-600',
  },
  {
    icon: ClipboardCheck,
    title: 'Intelligent Verification',
    description:
      'Answer targeted clarification questions to help resolve uncertain observations and improve assessment accuracy.',
    color: 'bg-violet-100 text-violet-600',
  },
  {
    icon: ListChecks,
    title: 'Corrective Actions',
    description:
      'Receive practical, prioritized recommendations to address identified potential heating and electrical hazards.',
    color: 'bg-emerald-100 text-emerald-600',
  },
  {
    icon: RefreshCw,
    title: 'Safety Reassessment',
    description:
      'Reassess your room after making improvements and compare potential hazards before and after corrective actions.',
    color: 'bg-indigo-100 text-indigo-600',
  },
]

function FeaturesSection() {
  return (
    <section
      id="features"
      className="bg-slate-50 py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">

        <div className="mx-auto mb-14 max-w-3xl text-center">

          <p className="mb-4 text-sm font-bold uppercase tracking-widest text-orange-600">
            Intelligent Safety Features
          </p>

          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
            More than a simple
            <span className="text-orange-600">
              {' '}safety check.
            </span>
          </h2>

          <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
            HeatSafe combines AI-assisted observations,
            electrical assessment and practical safety
            guidance into one connected experience.
          </p>

        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

          {features.map((feature) => {
            const Icon = feature.icon

            return (
              <article
                key={feature.title}
                className="group rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-orange-200 hover:shadow-xl"
              >
                <div
                  className={`mb-6 flex h-14 w-14 items-center justify-center rounded-xl ${feature.color}`}
                >
                  <Icon size={27} strokeWidth={1.8} />
                </div>

                <h3 className="mb-3 text-xl font-bold tracking-tight text-slate-900">
                  {feature.title}
                </h3>

                <p className="text-sm leading-7 text-slate-600">
                  {feature.description}
                </p>

              </article>
            )
          })}

        </div>

      </div>
    </section>
  )
}

export default FeaturesSection
