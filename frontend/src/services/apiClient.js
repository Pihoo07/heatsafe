
import axios from 'axios'
import authService from './authService.js'

const env = import.meta.env ?? {}

export const USE_MOCK_API =
  env.VITE_USE_MOCK_API === 'true'

export const API_BASE_URL = (
  env.VITE_API_BASE_URL || ''
).trim().replace(/\/+$/, '')

export const API_TIMEOUT = 30000

export const ANALYSIS_TIMEOUT = 120000

export const AUTH_SESSION_EXPIRED_EVENT =
  'heatsafe:auth-session-expired'

export class ApiError extends Error {
  constructor({
    message = 'Something went wrong.',
    code = 'UNKNOWN_ERROR',
    status = null,
    details = [],
    requestId = null,
    retryable = false,
  } = {}) {
    super(message)

    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
    this.requestId = requestId
    this.retryable = retryable
  }
}

/*
 * Validate backend API configuration.
 */
export function validateApiConfiguration() {
  if (USE_MOCK_API) {
    return
  }

  try {
    const url = new URL(API_BASE_URL)

    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error('Invalid API URL')
    }
  } catch {
    throw new ApiError({
      code: 'API_CONFIGURATION_ERROR',
      message:
        'A valid HTTPS backend API URL is required.',
    })
  }
}

/*
 * Identify the public health endpoint.
 */
function isPublicEndpoint(config) {
  const method = (
    config.method || 'get'
  ).toLowerCase()

  return (
    method === 'get' &&
    config.url === '/health'
  )
}

/*
 * Create an error for requests belonging
 * to an outdated authentication session.
 */
function createSessionChangedError() {
  return new ApiError({
    code: 'REQUEST_CANCELLED',
    message:
      'The request was cancelled because your authentication session changed.',
    retryable: false,
  })
}

function assertCurrentSession(generation) {
  if (
    generation !==
    authService.getSessionGeneration()
  ) {
    throw createSessionChangedError()
  }
}

function isStaleRequest(config) {
  return (
    config &&
    typeof config.heatSafeSessionGeneration ===
      'number' &&
    config.heatSafeSessionGeneration !==
      authService.getSessionGeneration()
  )
}

/*
 * Notify AuthProvider about an invalid session.
 * Ignore events from previous authentication sessions.
 */
function notifySessionExpired(
  accessToken,
  generation
) {
  if (
    USE_MOCK_API ||
    typeof window === 'undefined' ||
    generation !==
      authService.getSessionGeneration()
  ) {
    return
  }

  window.dispatchEvent(
    new CustomEvent(
      AUTH_SESSION_EXPIRED_EVENT,
      {
        detail: {
          accessToken,
          generation,
        },
      }
    )
  )
}

/*
 * Retrieve the current Cognito access token.
 */
async function getAuthenticatedAccessToken(
  generation
) {
  try {
    assertCurrentSession(generation)

    const accessToken =
      await authService.getAccessToken()

    assertCurrentSession(generation)

    if (
      typeof accessToken !== 'string' ||
      !accessToken.trim()
    ) {
      throw new ApiError({
        code: 'AUTH_REQUIRED',
        status: 401,
        message:
          'Please sign in to continue your safety audit.',
      })
    }

    return accessToken
  } catch (error) {
    if (
      generation !==
        authService.getSessionGeneration() ||
      error?.code === 'AUTH_CANCELLED' ||
      error?.code === 'REQUEST_CANCELLED'
    ) {
      throw createSessionChangedError()
    }

    if (
      error?.code === 'AUTH_NOT_CONFIGURED'
    ) {
      throw new ApiError({
        code: 'AUTH_CONFIGURATION_ERROR',
        message:
          'Authentication is temporarily unavailable.',
      })
    }

    if (
      error?.code === 'NetworkError' ||
      error?.code === 'TimeoutError'
    ) {
      throw new ApiError({
        code: 'NETWORK_ERROR',
        message:
          'Unable to validate your session. Check your internet connection and try again.',
        retryable: true,
      })
    }

    if (
      [
        'AUTH_REQUIRED',
        'SESSION_EXPIRED',
        'NotAuthorizedException',
        'UserNotFoundException',
        'UserNotConfirmedException',
      ].includes(error?.code)
    ) {
      notifySessionExpired(
        null,
        generation
      )

      throw new ApiError({
        code: 'AUTH_REQUIRED',
        status: 401,
        message:
          'Your session has expired or is unavailable. Please sign in again.',
      })
    }

    throw new ApiError({
      code: 'AUTH_SESSION_ERROR',
      message:
        'Unable to validate your authentication session. Please try again.',
      retryable: true,
    })
  }
}

/*
 * Normalize backend and network errors.
 */
export function normalizeApiError(error) {
  if (error instanceof ApiError) {
    return error
  }

  if (
    axios.isCancel(error) ||
    error?.code === 'ERR_CANCELED' ||
    error?.code === 'AUTH_CANCELLED'
  ) {
    return new ApiError({
      code: 'REQUEST_CANCELLED',
      message: 'The request was cancelled.',
    })
  }

  if (
    error?.code === 'ECONNABORTED' ||
    error?.code === 'ETIMEDOUT'
  ) {
    return new ApiError({
      code: 'REQUEST_TIMEOUT',
      message:
        'The request timed out. Please try again later.',
      retryable: true,
    })
  }

  if (error?.response) {
    const { status, data } = error.response

    const isBackendError =
      data !== null &&
      typeof data === 'object' &&
      data.status === 'error'

    const details =
      isBackendError &&
      Array.isArray(data.details)
        ? data.details
        : []

    const requestId =
      isBackendError
        ? data.request_id ?? null
        : null

    if (status === 401) {
      return new ApiError({
        code: 'UNAUTHORIZED',
        message:
          'Your session is no longer authorized. Please sign in again.',
        status,
        details,
        requestId,
        retryable: false,
      })
    }

    if (status === 403) {
      return new ApiError({
        code: 'ACCESS_DENIED',
        message:
          'You do not have permission to access this resource.',
        status,
        details,
        requestId,
        retryable: false,
      })
    }

    return new ApiError({
      code:
        isBackendError &&
        typeof data.error_code === 'string'
          ? data.error_code
          : `HTTP_${status}`,

      message:
        isBackendError &&
        typeof data.message === 'string'
          ? data.message
          : 'The server could not complete the request.',

      status,
      details,
      requestId,

      retryable:
        isBackendError &&
        typeof data.retryable === 'boolean'
          ? data.retryable
          : status === 429 || status >= 500,
    })
  }

  if (
    error?.request ||
    error?.code === 'ERR_NETWORK'
  ) {
    return new ApiError({
      code: 'NETWORK_ERROR',
      message:
        'Unable to connect to the HeatSafe server. Check your internet connection.',
      retryable: true,
    })
  }

  return new ApiError({
    code: 'UNKNOWN_ERROR',
    message:
      'An unexpected error occurred. Please try again.',
  })
}

/*
 * Dedicated HeatSafe backend API client.
 * Never use this instance for presigned S3 uploads.
 */
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  allowAbsoluteUrls: false,

  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

/*
 * Request interceptor.
 */
apiClient.interceptors.request.use(
  async (config) => {
    if (USE_MOCK_API) {
      throw new ApiError({
        code: 'MOCK_MODE_ACTIVE',
        message:
          'Live API requests are disabled in mock mode.',
      })
    }

    validateApiConfiguration()

    if (
      typeof config.url !== 'string' ||
      !config.url.startsWith('/') ||
      config.url.startsWith('//') ||
      config.url.includes('\\') ||
      Array.from(config.url).some((character) => {
  const code = character.charCodeAt(0)
  return code <= 32 || code === 127
})
    ) {
      throw new ApiError({
        code: 'INVALID_API_ENDPOINT',
        message: 'The API endpoint is invalid.',
      })
    }

    // Keep requests restricted to the
    // configured HeatSafe backend.
    config.baseURL = API_BASE_URL
    config.allowAbsoluteUrls = false

    config.headers.delete('Authorization')
    delete config.auth
    delete config.heatSafeSessionGeneration

    // Public endpoints do not require Cognito.
    if (isPublicEndpoint(config)) {
      return config
    }

    const generation =
      authService.getSessionGeneration()

    config.heatSafeSessionGeneration =
      generation

    const accessToken =
      await getAuthenticatedAccessToken(
        generation
      )

    // Verify the session has not changed
    // while retrieving or refreshing the token.
    assertCurrentSession(generation)

    config.headers.set(
      'Authorization',
      `Bearer ${accessToken}`
    )

    return config
  }
)

/*
 * Response interceptor.
 */
apiClient.interceptors.response.use(
  (response) => {
    // Discard responses from old sessions.
    if (isStaleRequest(response.config)) {
      throw createSessionChangedError()
    }

    const data = response.data

    if (
      !data ||
      typeof data !== 'object' ||
      Array.isArray(data)
    ) {
      throw new ApiError({
        code: 'INVALID_API_RESPONSE',
        message:
          'The server returned an invalid response.',
        status: response.status,
      })
    }

    if (data.status === 'error') {
      throw normalizeApiError({ response })
    }

    return response
  },

  (error) => {
    const config = error?.config
    const status = error?.response?.status

    // An old request must not affect
    // a newly authenticated session.
    if (isStaleRequest(config)) {
      return Promise.reject(
        createSessionChangedError()
      )
    }

    if (
      status === 401 &&
      config &&
      !isPublicEndpoint(config) &&
      typeof config.heatSafeSessionGeneration ===
        'number'
    ) {
      const authorization =
        config.headers?.get?.('Authorization') ||
        config.headers?.Authorization ||
        null

      const accessToken =
        typeof authorization === 'string' &&
        authorization.startsWith('Bearer ')
          ? authorization.slice(7)
          : null

      if (accessToken) {
        notifySessionExpired(
          accessToken,
          config.heatSafeSessionGeneration
        )
      }
    }

    // HTTP 403 does not invalidate authentication.

    return Promise.reject(
      normalizeApiError(error)
    )
  }
)

export default apiClient
