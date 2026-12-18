
import {
  Brain,
  UserCheck,
  ListChecks,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react'

const benefits = [
  {
    icon: Brain,
    title: 'AI-Assisted Insights',
    description:
      'Understand potential visible hazards through intelligent image analysis and structured safety observations.',
  },
  {
    icon: UserCheck,
    title: 'Human Verification',
    description:
      'Stay involved in the assessment by clarifying uncertain observations and providing relevant safety details.',
  },
  {
    icon: ListChecks,
    title: 'Actionable Guidance',
    description:
      'Move beyond hazard identification with practical recommendations and prioritized corrective actions.',
  },
  {
    icon: RefreshCw,
    title: 'Continuous Improvement',
    description:
      'Reassess potential hazards after making improvements and understand how your room assessment has changed.',
  },
]

function WhyHeatSafeSection() {
  return (
    <section
      id="why-heatsafe"
      className="bg-slate-50 py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">

        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">

          <div>

            <p className="mb-4 text-sm font-bold uppercase tracking-widest text-orange-600">
              Why HeatSafe
            </p>

            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              Built for awareness.
              <span className="mt-2 block text-orange-600">
                Designed for action.
              </span>
            </h2>

            <p className="mt-6 text-base leading-8 text-slate-600 sm:text-lg">
              Winter heating safety involves more than
              identifying visible hazards. HeatSafe brings
              together AI-assisted observations, electrical
              information and human verification to support
              informed safety decisions.
            </p>

            <div className="mt-8 rounded-2xl border border-orange-200 bg-orange-50 p-6">

              <div className="flex items-start gap-4">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                  <ShieldAlert size={24} />
                </div>

                <div>
                  <h3 className="mb-2 font-bold text-slate-900">
                    Safety comes first.
                  </h3>

                  <p className="text-sm leading-7 text-slate-600">
                    HeatSafe identifies potential hazards.
                    It cannot measure carbon monoxide levels,
                    determine exact physical distances or
                    certify that a room is safe. It does not
                    replace professional safety inspections.
                  </p>
                </div>

              </div>

            </div>

          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

            {benefits.map((benefit) => {
              const Icon = benefit.icon

              return (
                <article
                  key={benefit.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-orange-200 hover:shadow-lg"
                >

                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                    <Icon size={25} strokeWidth={1.8} />
                  </div>

                  <h3 className="mb-3 text-lg font-bold tracking-tight text-slate-900">
                    {benefit.title}
                  </h3>

                  <p className="text-sm leading-7 text-slate-600">
                    {benefit.description}
                  </p>

                </article>
              )
            })}

          </div>

        </div>

      </div>
    </section>
  )
}

export default WhyHeatSafeSection
