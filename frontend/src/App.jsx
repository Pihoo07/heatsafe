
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
import ReassessmentPage from './pages/ReassessmentPage'
import PlaceholderPage from './pages/PlaceholderPage'
import NotFoundPage from './pages/NotFoundPage'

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

              <Route
                path="audit/reassess"
                element={<ReassessmentPage />}
              />

              <Route
                path="audit/comparison"
                element={
                  <PlaceholderPage
                    title="Before and After Comparison"
                    description="Compare initial and reassessed safety findings."
                  />
                }
              />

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
