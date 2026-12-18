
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
import UploadPage from './pages/UploadPage'
import QuestionnairePage from './pages/QuestionnairePage'
import AnalyzingPage from './pages/AnalyzingPage'
import ResultsPage from './pages/ResultsPage'
import VerificationPage from './pages/VerificationPage'
import CorrectiveActionsPage from './pages/CorrectiveActionsPage'
import PlaceholderPage from './pages/PlaceholderPage'
import NotFoundPage from './pages/NotFoundPage'

const auditRoutes = [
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

          <Route element={<AuditLayout />}>
            <Route element={<AuditRouteGuard />}>

              <Route
                path="audit"
                element={<UploadPage />}
              />

              <Route
                path="audit/details"
                element={<QuestionnairePage />}
              />

              <Route
                path="audit/analyzing"
                element={<AnalyzingPage />}
              />

              <Route
                path="audit/results"
                element={<ResultsPage />}
              />

              <Route
                path="audit/verify"
                element={<VerificationPage />}
              />

              <Route
                path="audit/actions"
                element={<CorrectiveActionsPage />}
              />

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
