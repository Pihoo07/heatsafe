
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import AuthContext from './AuthContext.js'
import authService from '../services/authService.js'

import {
  AUTH_SESSION_EXPIRED_EVENT,
} from '../services/apiClient.js'

const initialAuthState = {
  user: null,
  isAuthenticated: false,
  isInitializing: true,
  isLoading: false,
  error: null,
  sessionVersion: 0,
}

export default function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(
    initialAuthState
  )

  const operationRef = useRef(0)
  const busyRef = useRef(false)
  const sessionRef = useRef(null)

  const isMockMode = authService.isMockMode()
  const isConfigured = authService.isConfigured()

  /*
   * Clear local authentication state and advance
   * the session version to isolate private data.
   */
  const clearSession = useCallback((message = null) => {
    operationRef.current += 1
    sessionRef.current = null

    setAuthState((previous) => ({
      ...initialAuthState,
      isInitializing: false,
      error: message,
      sessionVersion: previous.sessionVersion + 1,
    }))
  }, [])

  /*
   * Restore an existing Cognito session.
   */
  useEffect(() => {
    let cancelled = false

    const operationId = ++operationRef.current

    async function initializeAuth() {
      try {
        if (isMockMode) {
          return
        }

        if (!isConfigured) {
          throw new Error(
            'Authentication configuration is unavailable.'
          )
        }

        const session =
          await authService.getSession()

        if (
          cancelled ||
          operationRef.current !== operationId
        ) {
          return
        }

        if (session?.user) {
          sessionRef.current = session

          setAuthState((previous) => ({
            ...previous,
            user: session.user,
            isAuthenticated: true,
            error: null,
            sessionVersion:
              previous.sessionVersion + 1,
          }))
        }
      } catch (error) {
        if (
          cancelled ||
          operationRef.current !== operationId
        ) {
          return
        }

        sessionRef.current = null

        setAuthState((previous) => ({
          ...previous,
          user: null,
          isAuthenticated: false,
          error: isConfigured
            ? null
            : error.message,
        }))
      } finally {
        if (
          !cancelled &&
          operationRef.current === operationId
        ) {
          setAuthState((previous) => ({
            ...previous,
            isInitializing: false,
          }))
        }
      }
    }

    Promise.resolve().then(() => {
      if (!cancelled) {
        return initializeAuth()
      }
    })

    return () => {
      cancelled = true
    }
  }, [isMockMode, isConfigured])

  /*
   * Shared authentication operation handler.
   */
  const runAuthOperation = useCallback(
    async (operation, onSuccess) => {
      if (busyRef.current) {
        return {
          success: false,
          code: 'AUTH_BUSY',
          message:
            'An authentication request is already in progress.',
        }
      }

      busyRef.current = true

      const operationId = ++operationRef.current

      setAuthState((previous) => ({
        ...previous,
        isLoading: true,
        error: null,
      }))

      try {
        const result = await operation()

        if (
          operationRef.current !== operationId
        ) {
          return {
            success: false,
            code: 'AUTH_CANCELLED',
            message:
              'The authentication operation was cancelled.',
          }
        }

        if (onSuccess) {
          onSuccess(result)
        }

        return {
          success: true,
          data: result,
        }
      } catch (error) {
        const message =
          error?.message ||
          'Authentication failed. Please try again.'

        const code =
          error?.code || 'AUTH_ERROR'

        if (
          operationRef.current === operationId
        ) {
          setAuthState((previous) => ({
            ...previous,
            error: message,
          }))
        }

        return {
          success: false,
          code,
          message,
        }
      } finally {
        busyRef.current = false

        if (
          operationRef.current === operationId
        ) {
          setAuthState((previous) => ({
            ...previous,
            isLoading: false,
            isInitializing: false,
          }))
        }
      }
    },
    []
  )

  /*
   * Register a new user.
   */
  const signUp = useCallback(
    (email, password) =>
      runAuthOperation(() =>
        authService.signUp(email, password)
      ),
    [runAuthOperation]
  )

  /*
   * Confirm email verification.
   */
  const confirmSignUp = useCallback(
    (email, code) =>
      runAuthOperation(() =>
        authService.confirmSignUp(email, code)
      ),
    [runAuthOperation]
  )

  /*
   * Resend the email verification code.
   */
  const resendConfirmationCode = useCallback(
    (email) =>
      runAuthOperation(() =>
        authService.resendConfirmationCode(email)
      ),
    [runAuthOperation]
  )

  /*
   * Authenticate the user and establish a new
   * frontend session boundary.
   */
  const signIn = useCallback(
    (email, password) =>
      runAuthOperation(
        () => authService.signIn(email, password),
        (session) => {
          sessionRef.current = session

          setAuthState((previous) => ({
            ...previous,
            user: session.user,
            isAuthenticated: true,
            error: null,
            sessionVersion:
              previous.sessionVersion + 1,
          }))
        }
      ),
    [runAuthOperation]
  )

  /*
   * Sign out manually.
   */
  const signOut = useCallback(() => {
    if (busyRef.current) {
      return {
        success: false,
        message:
          'Please wait for the current authentication request to finish.',
      }
    }

    try {
      authService.signOut()
    } catch {
      const message =
        'Unable to clear the stored session. Please try again.'

      setAuthState((previous) => ({
        ...previous,
        isInitializing: false,
        isLoading: false,
        error: message,
      }))

      return {
        success: false,
        message,
      }
    }

    clearSession()

    return {
      success: true,
    }
  }, [clearSession])

  /*
   * Handle unauthorized API responses.
   *
   * Verify both the authentication generation
   * and rejected token before clearing a session.
   */
  useEffect(() => {
    if (isMockMode) {
      return
    }

    let cancelled = false
    let handlingExpiration = false

    async function handleSessionExpired(event) {
      const generation =
        event.detail?.generation

      if (
        cancelled ||
        handlingExpiration ||
        busyRef.current ||
        !sessionRef.current ||
        generation !==
          authService.getSessionGeneration()
      ) {
        return
      }

      handlingExpiration = true

      const operationId = operationRef.current

      const rejectedToken =
        event.detail?.accessToken || null

      try {
        let currentSession = null

        try {
          currentSession =
            await authService.getSession()
        } catch (error) {
          const invalidSessionCodes = [
            'AUTH_REQUIRED',
            'SESSION_EXPIRED',
            'NotAuthorizedException',
            'UserNotFoundException',
            'UserNotConfirmedException',
          ]

          if (
            !invalidSessionCodes.includes(error?.code)
          ) {
            // Do not log out on an unknown or
            // temporary session validation failure.
            return
          }
        }

        if (
          cancelled ||
          operationRef.current !== operationId ||
          busyRef.current ||
          generation !==
            authService.getSessionGeneration()
        ) {
          return
        }

        if (currentSession?.accessToken) {
          sessionRef.current = currentSession

          // Ignore an old response if Cognito has
          // already established a different token.
          if (
            !rejectedToken ||
            rejectedToken !== currentSession.accessToken
          ) {
            return
          }
        }

        const message =
          'Your session has expired. Please sign in again.'

        try {
          authService.signOut()
        } catch {
          clearSession(
            'Your session is no longer authorized. Stored session cleanup could not be completed.'
          )
          return
        }

        clearSession(message)
      } finally {
        handlingExpiration = false
      }
    }

    window.addEventListener(
      AUTH_SESSION_EXPIRED_EVENT,
      handleSessionExpired
    )

    return () => {
      cancelled = true

      window.removeEventListener(
        AUTH_SESSION_EXPIRED_EVENT,
        handleSessionExpired
      )
    }
  }, [isMockMode, clearSession])

  /*
   * Clear displayed authentication errors.
   */
  const clearError = useCallback(() => {
    setAuthState((previous) => ({
      ...previous,
      error: null,
    }))
  }, [])

  const value = {
    ...authState,

    isMockMode,
    isConfigured,

    canAccessAudit:
      isMockMode || authState.isAuthenticated,

    signUp,
    confirmSignUp,
    resendConfirmationCode,
    signIn,
    signOut,
    clearError,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
