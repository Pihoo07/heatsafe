
import { Link } from 'react-router-dom'
import { Home } from 'lucide-react'

function NotFoundPage() {
  return (
    <section className="flex min-h-[65vh] items-center bg-snow py-16">
      <div className="page-container text-center">

        <h1 className="font-heading text-8xl font-extrabold text-heat">
          404
        </h1>

        <h2 className="mt-5 text-3xl font-bold text-midnight">
          Page not found
        </h2>

        <p className="mt-4 text-slate-600">
          The page you are looking for does not exist.
        </p>

        <Link to="/" className="btn-primary mt-8">
          <Home size={18} />
          Return to Home
        </Link>

      </div>
    </section>
  )
}

export default NotFoundPage
