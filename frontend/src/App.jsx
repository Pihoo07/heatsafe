
import {
  BrowserRouter,
  Routes,
  Route,
} from 'react-router-dom'

import AppLayout from './components/layout/AppLayout'
import ScrollToTop from './components/layout/ScrollToTop'
import AuditLayout from './components/audit/AuditLayout'
import AuditRouteGuard from './components/audit/AuditRouteGuard'

import HomePage from './pages/HomePage'
import AboutPage from './pages/AboutPage'
import PlaceholderPage from './pages/PlaceholderPage'
import NotFoundPage from './pages/NotFoundPage'

const auditRoutes = [
  {
    path: 'audit',
    title: 'Upload Room Image',
    description:
      'Upload a photograph of your room for safety assessment.',
  },
  {
    path: 'audit/details',
    title: 'Safety Questionnaire',
    description:
      'Provide information about heating devices, electrical connections and ventilation.',
  },
  {
    path: 'audit/analyzing',
    title: 'Analyzing Your Room',
    description:
      'Processing room information and potential safety hazards.',
  },
  {
    path: 'audit/results',
    title: 'Safety Audit Results',
    description:
      'Review identified potential hazards and electrical analysis.',
  },
  {
    path: 'audit/verify',
    title: 'Verify Detected Hazards',
    description:
      'Clarify uncertain observations through user verification.',
  },
  {
    path: 'audit/actions',
    title: 'Corrective Actions',
    description:
      'Review recommended actions to reduce identified risks.',
  },
  {
    path: 'audit/reassess',
    title: 'Safety Reassessment',
    description:
      'Reassess potential hazards after corrective actions.',
  },
  {
    path: 'audit/comparison',
    title: 'Before and After Comparison',
    description:
      'Compare initial and reassessed safety findings.',
  },
]

function App() {
  return (
    <BrowserRouter>

      <ScrollToTop />

      <Routes>

        <Route element={<AppLayout />}>

          <Route index element={<HomePage />} />

          <Route
            path="about"
            element={<AboutPage />}
          />

          {/* Shared audit workspace */}
          <Route element={<AuditLayout />}>

            {/* Audit workflow protection */}
            <Route element={<AuditRouteGuard />}>

              {auditRoutes.map((route) => (
                <Route
                  key={route.path}
                  path={route.path}
                  element={
                    <PlaceholderPage
                      title={route.title}
                      description={route.description}
                    />
                  }
                />
              ))}

            </Route>

          </Route>

          <Route
            path="*"
            element={<NotFoundPage />}
          />

        </Route>

      </Routes>

    </BrowserRouter>
  )
}

export default App
