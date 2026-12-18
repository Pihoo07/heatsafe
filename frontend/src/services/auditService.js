
import axios from 'axios'

import apiClient, {
  ApiError,
  USE_MOCK_API,
  API_TIMEOUT,
  ANALYSIS_TIMEOUT,
  normalizeApiError,
  validateApiConfiguration,
} from './apiClient.js'

import mockService from './mockService.js'

export const API_MODE = USE_MOCK_API ? 'mock' : 'live'

export const UPLOAD_TIMEOUT = 60000

const uploadClient = axios.create({
  timeout: UPLOAD_TIMEOUT,
  withCredentials: false,
})

export function isMockMode() {
  return USE_MOCK_API
}

export async function healthCheck() {
  if (USE_MOCK_API) {
    return mockService.healthCheck()
  }

  const response = await apiClient.get('/health')

  return response.data
}

export async function getUploadUrl(metadata) {
  if (USE_MOCK_API) {
    return mockService.getUploadUrl(metadata)
  }

  const response = await apiClient.post(
    '/upload-url',
    metadata
  )

  return response.data
}

export async function uploadImage(
  uploadData,
  file,
  onProgress
) {
  if (USE_MOCK_API) {
    return mockService.uploadImage(
      uploadData,
      file,
      onProgress
    )
  }

  validateApiConfiguration()

  if (
    !file ||
    !uploadData?.upload_url ||
    !uploadData?.object_key ||
    uploadData.upload_method !== 'PUT'
  ) {
    throw new ApiError({
      code: 'INVALID_UPLOAD',
      message: 'Valid image and upload information are required.',
    })
  }

  if (uploadData.is_mock) {
    throw new ApiError({
      code: 'MOCK_UPLOAD_NOT_ALLOWED',
      message: 'Demonstration upload information cannot be used in live mode.',
    })
  }

  let uploadUrl

  try {
    uploadUrl = new URL(uploadData.upload_url)

    if (
      uploadUrl.protocol !== 'https:' ||
      uploadUrl.username ||
      uploadUrl.password ||
      uploadUrl.hash ||
      uploadUrl.hostname.endsWith('.invalid')
    ) {
      throw new Error('Invalid upload URL')
    }
  } catch {
    throw new ApiError({
      code: 'INVALID_UPLOAD_URL',
      message: 'The server returned an invalid upload URL.',
    })
  }

  const headers = uploadData.headers

  if (
    !headers ||
    typeof headers !== 'object' ||
    Array.isArray(headers)
  ) {
    throw new ApiError({
      code: 'INVALID_UPLOAD_HEADERS',
      message: 'The server returned invalid upload headers.',
    })
  }

  const contentTypeEntry = Object.entries(headers).find(
    ([name]) => name.toLowerCase() === 'content-type'
  )

  if (
    !contentTypeEntry ||
    contentTypeEntry[1] !== file.type
  ) {
    throw new ApiError({
      code: 'INVALID_UPLOAD_CONTENT_TYPE',
      message: 'The image type does not match the upload information.',
    })
  }

  try {
    await uploadClient.put(
      uploadData.upload_url,
      file,
      {
        headers,
        timeout: UPLOAD_TIMEOUT,

        onUploadProgress: (event) => {
          if (
            typeof onProgress === 'function' &&
            event.total > 0
          ) {
            const progress = Math.round(
              (event.loaded / event.total) * 100
            )

            onProgress(
              Math.max(0, Math.min(99, progress))
            )
          }
        },
      }
    )

    if (typeof onProgress === 'function') {
      onProgress(100)
    }

    return {
      status: 'success',
      object_key: uploadData.object_key,
      is_mock: false,
    }
  } catch (error) {
    if (error?.response?.status === 403) {
      throw new ApiError({
        code: 'UPLOAD_ACCESS_DENIED',
        message:
          'The image upload was denied or has expired. Please request a new upload URL.',
        status: 403,
      })
    }

    throw normalizeApiError(error)
  }
}

export async function createAudit(payload) {
  if (USE_MOCK_API) {
    return mockService.createAudit(payload)
  }

  const response = await apiClient.post(
    '/audit',
    payload,
    {
      timeout: ANALYSIS_TIMEOUT,
    }
  )

  return response.data
}

export async function verifyAudit(payload) {
  if (USE_MOCK_API) {
    return mockService.verifyAudit(payload)
  }

  const response = await apiClient.post(
    '/verify',
    payload,
    {
      timeout: API_TIMEOUT,
    }
  )

  return response.data
}

export async function reassessAudit(payload) {
  if (USE_MOCK_API) {
    return mockService.reassessAudit(payload)
  }

  const response = await apiClient.post(
    '/reassess',
    payload,
    {
      timeout: ANALYSIS_TIMEOUT,
    }
  )

  return response.data
}

export async function getAudit(auditId) {
  if (
    typeof auditId !== 'string' ||
    !auditId.trim() ||
    auditId === '.' ||
    auditId === '..'
  ) {
    throw new ApiError({
      code: 'INVALID_AUDIT_ID',
      message: 'A valid audit ID is required.',
    })
  }

  if (USE_MOCK_API) {
    return mockService.getAudit(auditId)
  }

  const response = await apiClient.get(
    `/audit/${encodeURIComponent(auditId)}`
  )

  return response.data
}

export async function simulateApiError() {
  if (!USE_MOCK_API) {
    throw new ApiError({
      code: 'MOCK_MODE_REQUIRED',
      message: 'Error simulation is available only in mock mode.',
    })
  }

  return mockService.simulateError()
}

export function resetService() {
  if (USE_MOCK_API) {
    mockService.reset()
  }
}

const auditService = {
  healthCheck,
  getUploadUrl,
  uploadImage,
  createAudit,
  verifyAudit,
  reassessAudit,
  getAudit,
  simulateApiError,
  resetService,
  isMockMode,
}

export default auditService
