
import {
  Camera,
  ClipboardList,
  ScanLine,
  ShieldCheck,
} from 'lucide-react'

const steps = [
  {
    number: '01',
    icon: Camera,
    title: 'Upload Your Room',
    description:
      'Capture or select a clear photograph of the room you want to assess.',
  },
  {
    number: '02',
    icon: ClipboardList,
    title: 'Provide Safety Details',
    description:
      'Share information about heating devices, electrical connections and ventilation.',
  },
  {
    number: '03',
    icon: ScanLine,
    title: 'Analyze and Verify',
    description:
      'Review potential hazards and answer clarification questions when needed.',
  },
  {
    number: '04',
    icon: ShieldCheck,
    title: 'Correct and Reassess',
    description:
      'Review recommended improvements and reassess potential risks after taking action.',
  },
]

function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="relative overflow-hidden bg-slate-900 py-20 sm:py-24 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-orange-500/10 blur-[120px]"
      />

      <div className="relative mx-auto max-w-7xl px-6 lg:px-8">

        <div className="mx-auto mb-16 max-w-3xl text-center">

          <p className="mb-4 text-sm font-bold uppercase tracking-widest text-orange-400">
            How It Works
          </p>

          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Your journey to a
            <span className="text-orange-500">
              {' '}safer home.
            </span>
          </h2>

          <p className="mt-5 text-base leading-relaxed text-slate-400 sm:text-lg">
            Four simple steps to better understand
            potential winter heating hazards.
          </p>

        </div>

        <div className="relative">

          <div
            aria-hidden="true"
            className="absolute left-[12.5%] right-[12.5%] top-10 hidden border-t border-dashed border-orange-500/30 lg:block"
          />

          <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">

            {steps.map((step) => {
              const Icon = step.icon

              return (
                <article
                  key={step.number}
                  className="relative flex flex-col items-center text-center"
                >
                  <div className="relative mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-orange-500/30 bg-slate-800 text-orange-500 shadow-lg shadow-orange-500/5">

                    <Icon size={34} strokeWidth={1.7} />

                    <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-orange-500 text-xs font-bold text-slate-950">
                      {step.number}
                    </span>

                  </div>

                  <h3 className="mb-3 text-lg font-bold text-white">
                    {step.title}
                  </h3>

                  <p className="max-w-xs text-sm leading-7 text-slate-400">
                    {step.description}
                  </p>

                </article>
              )
            })}

          </div>

        </div>

        <div className="mt-16 text-center">
          <p className="text-sm text-slate-400">
            Detect.
            <span className="mx-2 text-orange-500">•</span>
            Correct.
            <span className="mx-2 text-orange-500">•</span>
            Protect.
          </p>
        </div>

      </div>
    </section>
  )
}

export default HowItWorksSection
