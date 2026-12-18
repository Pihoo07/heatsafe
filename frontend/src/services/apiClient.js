
import axios from 'axios'

const env = import.meta.env ?? {}

export const USE_MOCK_API =
  env.VITE_USE_MOCK_API === 'true'

export const API_BASE_URL = (
  env.VITE_API_BASE_URL || ''
).trim().replace(/\/+$/, '')

export const API_TIMEOUT = 30000

export const ANALYSIS_TIMEOUT = 120000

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

export function normalizeApiError(error) {
  if (error instanceof ApiError) {
    return error
  }

  if (
    axios.isCancel(error) ||
    error?.code === 'ERR_CANCELED'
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

      details:
        isBackendError && Array.isArray(data.details)
          ? data.details
          : [],

      requestId:
        isBackendError
          ? data.request_id ?? null
          : null,

      retryable:
        isBackendError &&
        typeof data.retryable === 'boolean'
          ? data.retryable
          : status === 429 || status >= 500,
    })
  }

  if (error?.request || error?.code === 'ERR_NETWORK') {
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

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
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
    config.url.includes('\\')
  ) {
    throw new ApiError({
      code: 'INVALID_API_ENDPOINT',
      message: 'The API endpoint is invalid.',
    })
  }

  return config
})

apiClient.interceptors.response.use(
  (response) => {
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
    return Promise.reject(normalizeApiError(error))
  }
)

export default apiClient
