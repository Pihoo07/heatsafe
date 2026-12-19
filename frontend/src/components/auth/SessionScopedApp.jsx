
import App from '../../App.jsx'
import AuditProvider from '../../context/AuditProvider.jsx'
import useAuth from '../../hooks/useAuth.js'

export default function SessionScopedApp() {
  const {
    isMockMode,
    isAuthenticated,
    sessionVersion,
    user,
  } = useAuth()

  const sessionKey = isMockMode
    ? 'mock-session'
    : isAuthenticated
      ? `authenticated-${user?.sub || 'user'}-${sessionVersion}`
      : `anonymous-${sessionVersion}`

  return (
    <AuditProvider key={sessionKey}>
      <App />
    </AuditProvider>
  )
}
