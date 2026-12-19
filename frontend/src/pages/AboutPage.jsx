
import { ScanLine, Zap, Wind, RefreshCw } from 'lucide-react'
import Card from '../components/common/Card'
import SafetyDisclaimer from '../components/common/SafetyDisclaimer'

const features = [
  {
    icon: ScanLine,
    title: 'Visual Hazard Detection',
    description:
      'Identify potential visible heating hazards using room photographs.',
  },
  {
    icon: Zap,
    title: 'Electrical Load Analysis',
    description:
      'Assess electrical loads using supplied device and connection information.',
  },
  {
    icon: Wind,
    title: 'Ventilation Awareness',
    description:
      'Identify potential ventilation concerns using visual observations and user responses.',
  },
  {
    icon: RefreshCw,
    title: 'Safety Reassessment',
    description:
      'Review potential hazards after corrective actions have been taken.',
  },
]

function AboutPage() {
  return (
    <section className="bg-midnight py-20 text-white">
      <div className="page-container">

        <div className="mx-auto mb-14 max-w-3xl text-center">
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-heat">
            About Our Project
          </p>

          <h1 className="font-heading text-4xl font-extrabold md:text-5xl">
            Safer Homes with HeatSafe
          </h1>

          <p className="mt-6 leading-relaxed text-slate-400">
            HeatSafe combines AI-assisted image analysis,
            electrical assessment and safety-focused
            guidance to help households identify potential
            winter heating hazards.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {features.map((feature) => {
            const Icon = feature.icon

            return (
              <Card key={feature.title} dark hover>
                <Icon size={32} className="mb-5 text-heat" />

                <h2 className="text-xl font-bold">
                  {feature.title}
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-slate-400">
                  {feature.description}
                </p>
              </Card>
            )
          })}
        </div>

        <div className="mt-10">
          <SafetyDisclaimer dark />
        </div>

      </div>
    </section>
  )
}

export default AboutPage
