
import { Link } from 'react-router-dom'
import { ShieldCheck, ArrowRight } from 'lucide-react'

function HomePage() {
  return (
    <section className="flex min-h-[75vh] items-center bg-midnight py-20 text-white">
      <div className="page-container text-center">

        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-3xl border border-orange-500/30 bg-orange-500/10">
          <ShieldCheck
            size={44}
            className="text-heat"
          />
        </div>

        <p className="mb-5 text-sm font-semibold uppercase tracking-widest text-heat">
          AI-Powered Winter Home Safety
        </p>

        <h1 className="font-heading text-6xl font-extrabold tracking-tight md:text-8xl">
          Heat<span className="text-heat">Safe</span>
        </h1>

        <p className="mt-6 text-2xl text-slate-300">
          Detect. Correct. Protect.
        </p>

        <p className="mx-auto mt-5 max-w-xl leading-relaxed text-slate-400">
          Identify potential heating hazards and make
          informed decisions about your home safety.
        </p>

        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link to="/audit" className="btn-primary">
            Start Safety Audit
            <ArrowRight size={18} />
          </Link>

          <Link to="/about" className="btn-secondary">
            Learn More
          </Link>
        </div>

      </div>
    </section>
  )
}

export default HomePage
