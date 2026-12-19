
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './index.css'

import AuthProvider from './context/AuthProvider.jsx'
import SessionScopedApp from './components/auth/SessionScopedApp.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <SessionScopedApp />
    </AuthProvider>
  </StrictMode>
)
