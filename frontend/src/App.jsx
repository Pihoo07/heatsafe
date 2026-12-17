
import { useState } from 'react'
import { ArrowRight, ScanLine } from 'lucide-react'

import Button from './components/common/Button'
import Card from './components/common/Card'
import RiskBadge from './components/common/RiskBadge'
import Loader from './components/common/Loader'
import Logo from './components/common/Logo'
import SafetyDisclaimer from './components/common/SafetyDisclaimer'

function App() {
  const [showLoader, setShowLoader] = useState(false)

  return (
    <main className="min-h-screen bg-snow">

      <header className="bg-midnight py-6">
        <div className="page-container">
          <Logo dark showTagline />
        </div>
      </header>

      <div className="page-container space-y-8 py-10 animate-fade-in">

        <div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-heat-dark">
            HeatSafe Design System
          </p>

          <h1 className="section-heading">
            Component Library
          </h1>

          <p className="mt-2 text-slate-600">
            Reusable components for the HeatSafe application.
          </p>
        </div>

        <Card>
          <h2 className="mb-5 text-xl font-bold">
            Buttons
          </h2>

          <div className="flex flex-wrap gap-3">
            <Button>
              <ScanLine size={18} />
              Start Audit
              <ArrowRight size={18} />
            </Button>

            <Button variant="secondary">
              Go Back
            </Button>

            <Button variant="outline">
              Learn More
            </Button>

            <Button variant="danger">
              Remove Image
            </Button>

            <Button disabled>
              Disabled
            </Button>

            <Button loading>
              Processing
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className="mb-5 text-xl font-bold">
            Hazard Severity
          </h2>

          <div className="flex flex-wrap gap-3">
            {['critical', 'high', 'medium', 'low', 'unknown'].map(
              (severity) => (
                <RiskBadge
                  key={severity}
                  severity={severity}
                />
              )
            )}
          </div>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">

          <Card hover>
            <h2 className="text-xl font-bold">
              Light Workspace
            </h2>

            <p className="mt-2 text-slate-600">
              Used for audit forms and safety reports.
            </p>
          </Card>

          <Card dark hover>
            <h2 className="text-xl font-bold">
              Dark Workspace
            </h2>

            <p className="mt-2 text-slate-400">
              Used for premium landing page sections.
            </p>
          </Card>

        </div>

        <Card>
          <h2 className="mb-5 text-xl font-bold">
            Loading State
          </h2>

          <Button
            onClick={() => setShowLoader((previous) => !previous)}
          >
            {showLoader ? 'Hide Loader' : 'Test Loader'}
          </Button>

          {showLoader && (
            <Loader
              title="Analyzing your room"
              message="Demonstrating the HeatSafe loading interface."
            />
          )}
        </Card>

        <SafetyDisclaimer />

        <p className="text-center text-sm font-semibold text-green-700">
          HeatSafe component library initialized successfully.
        </p>

      </div>
    </main>
  )
}

export default App
