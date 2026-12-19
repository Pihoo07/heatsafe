
import { lazy, Suspense } from 'react'

import {
  BrowserRouter,
  Routes,
  Route,
} from 'react-router-dom'

import { LoaderCircle } from 'lucide-react'

import AppLayout from './components/layout/AppLayout.jsx'
import ScrollToTop from './components/layout/ScrollToTop.jsx'

import AuditLayout from './components/audit/AuditLayout.jsx'
import AuditRouteGuard from './components/audit/AuditRouteGuard.jsx'
import AuthRouteGuard from './components/auth/AuthRouteGuard.jsx'

// Keep the landing page immediately available.
import HomePage from './pages/HomePage.jsx'

// Public pages
const AboutPage = lazy(
  () => import('./pages/AboutPage.jsx')
)

const NotFoundPage = lazy(
  () => import('./pages/NotFoundPage.jsx')
)

// Authentication pages
const LoginPage = lazy(
  () => import('./pages/LoginPage.jsx')
)

const RegisterPage = lazy(
  () => import('./pages/RegisterPage.jsx')
)

const VerifyEmailPage = lazy(
  () => import('./pages/VerifyEmailPage.jsx')
)

// Audit workflow pages
const UploadPage = lazy(
  () => import('./pages/UploadPage.jsx')
)

const QuestionnairePage = lazy(
  () => import('./pages/QuestionnairePage.jsx')
)

const AnalyzingPage = lazy(
  () => import('./pages/AnalyzingPage.jsx')
)

const ResultsPage = lazy(
  () => import('./pages/ResultsPage.jsx')
)

const VerificationPage = lazy(
  () => import('./pages/VerificationPage.jsx')
)

const CorrectiveActionsPage = lazy(
  () => import('./pages/CorrectiveActionsPage.jsx')
)

const ReassessmentPage = lazy(
  () => import('./pages/ReassessmentPage.jsx')
)

const ComparisonPage = lazy(
  () => import('./pages/ComparisonPage.jsx')
)

/*
 * Lightweight loading state displayed while
 * a route's JavaScript chunk is being loaded.
 */
function PageLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[420px] flex-col items-center justify-center bg-slate-50 px-6 py-16"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-100 bg-orange-50">
        <LoaderCircle className="h-8 w-8 animate-spin text-orange-500" />
      </div>

      <p className="mt-5 text-base font-semibold text-slate-800">
        Loading HeatSafe...
      </p>

      <p className="mt-2 text-center text-sm text-slate-500">
        Please wait while we prepare your page.
      </p>
    </div>
  )
}

/*
 * Apply a loading boundary to individual pages
 * without replacing the navbar or audit layout.
 */
function LazyPage({ children }) {
  return (
    <Suspense fallback={<PageLoader />}>
      {children}
    </Suspense>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />

      <Routes>
        <Route element={<AppLayout />}>

          {/* Public pages */}
          <Route
            index
            element={<HomePage />}
          />

          <Route
            path="about"
            element={
              <LazyPage>
                <AboutPage />
              </LazyPage>
            }
          />

          {/* Authentication pages */}
          <Route
            path="login"
            element={
              <LazyPage>
                <LoginPage />
              </LazyPage>
            }
          />

          <Route
            path="register"
            element={
              <LazyPage>
                <RegisterPage />
              </LazyPage>
            }
          />

          <Route
            path="verify-email"
            element={
              <LazyPage>
                <VerifyEmailPage />
              </LazyPage>
            }
          />

          {/* Authentication-protected audit workflow */}
          <Route element={<AuthRouteGuard />}>

            <Route
              path="audit"
              element={<AuditLayout />}
            >

              {/* Audit workflow prerequisite protection */}
              <Route element={<AuditRouteGuard />}>

                {/* Step 1: Room image upload */}
                <Route
                  index
                  element={
                    <LazyPage>
                      <UploadPage />
                    </LazyPage>
                  }
                />

                {/* Step 2: Safety questionnaire */}
                <Route
                  path="details"
                  element={
                    <LazyPage>
                      <QuestionnairePage />
                    </LazyPage>
                  }
                />

                {/* Step 3: AI analysis */}
                <Route
                  path="analyzing"
                  element={
                    <LazyPage>
                      <AnalyzingPage />
                    </LazyPage>
                  }
                />

                {/* Step 4: Audit results */}
                <Route
                  path="results"
                  element={
                    <LazyPage>
                      <ResultsPage />
                    </LazyPage>
                  }
                />

                {/* Step 5: Verification */}
                <Route
                  path="verify"
                  element={
                    <LazyPage>
                      <VerificationPage />
                    </LazyPage>
                  }
                />

                {/* Step 6: Corrective actions */}
                <Route
                  path="actions"
                  element={
                    <LazyPage>
                      <CorrectiveActionsPage />
                    </LazyPage>
                  }
                />

                {/* Step 7: Reassessment */}
                <Route
                  path="reassess"
                  element={
                    <LazyPage>
                      <ReassessmentPage />
                    </LazyPage>
                  }
                />

                {/* Step 8: Safety comparison */}
                <Route
                  path="comparison"
                  element={
                    <LazyPage>
                      <ComparisonPage />
                    </LazyPage>
                  }
                />

              </Route>
            </Route>
          </Route>

          {/* Not found */}
          <Route
            path="*"
            element={
              <LazyPage>
                <NotFoundPage />
              </LazyPage>
            }
          />

        </Route>
      </Routes>
    </BrowserRouter>
  )
}
