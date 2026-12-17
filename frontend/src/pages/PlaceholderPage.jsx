
import { Link } from 'react-router-dom'
import { Construction, ArrowLeft } from 'lucide-react'
import Card from '../components/common/Card'

function PlaceholderPage({ title, description }) {
  return (
    <section className="min-h-[65vh] bg-snow py-16">
      <div className="page-container">

        <Card className="mx-auto max-w-2xl text-center">

          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/10">
            <Construction
              size={32}
              className="text-heat"
            />
          </div>

          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-heat-dark">
            HeatSafe Audit Workspace
          </p>

          <h1 className="section-heading">
            {title}
          </h1>

          <p className="mt-4 text-slate-600">
            {description}
          </p>

          <p className="mt-5 text-sm text-slate-500">
            Development in progress.
            This page will be implemented in an upcoming step.
          </p>

          <Link
            to="/"
            className="btn-secondary mt-8"
          >
            <ArrowLeft size={18} />
            Back to Home
          </Link>

        </Card>

      </div>
    </section>
  )
}

export default PlaceholderPage
