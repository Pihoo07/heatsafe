
import healthResponse from '../../../data/mock/health_response.json'
import uploadResponse from '../../../data/mock/upload_response.json'
import auditResponse from '../../../data/mock/audit_response.json'
import verifyResponse from '../../../data/mock/verify_response.json'
import reassessResponse from '../../../data/mock/reassess_response.json'
import errorResponse from '../../../data/mock/error_response.json'

import { ApiError, normalizeApiError } from './apiClient.js'

export const MOCK_DELAYS = Object.freeze({
  health: 300,
  uploadUrl: 500,
  upload: 1000,
  audit: 2500,
  verify: 1000,
  reassess: 2500,
  retrieve: 500,
  error: 500,
})

export const MOCK_NOTICE =
  'Demonstration only. These sample results are not based on your room image or safety details.'

const SUPPORTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

const MAX_IMAGE_SIZE = 5 * 1024 * 1024

let currentAudit = null
let uploadCounter = 0

const pendingUploads = new Map()
const completedUploads = new Set()

function delay(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

function cloneResponse(response) {
  return structuredClone(response)
}

function demoResponse(response) {
  return {
    ...cloneResponse(response),
    is_mock: true,
    mock_notice: MOCK_NOTICE,
  }
}

function validateImageMetadata(metadata) {
  if (
    !metadata ||
    typeof metadata.file_name !== 'string' ||
    !metadata.file_name.trim()
  ) {
    throw new ApiError({
      code: 'INVALID_FILE',
      message: 'Please select a valid image.',
      status: 400,
    })
  }

  if (!SUPPORTED_IMAGE_TYPES.includes(metadata.content_type)) {
    throw new ApiError({
      code: 'UNSUPPORTED_IMAGE_TYPE',
      message: 'Only JPEG, PNG and WebP images are supported.',
      status: 415,
    })
  }

  if (
    !Number.isInteger(metadata.file_size) ||
    metadata.file_size <= 0
  ) {
    throw new ApiError({
      code: 'INVALID_FILE',
      message: 'The selected image is empty or invalid.',
      status: 400,
    })
  }

  if (metadata.file_size > MAX_IMAGE_SIZE) {
    throw new ApiError({
      code: 'FILE_TOO_LARGE',
      message: 'The image must not exceed 5 MB.',
      status: 413,
    })
  }
}

function requireUploadedImage(objectKey) {
  if (!completedUploads.has(objectKey)) {
    throw new ApiError({
      code: 'IMAGE_NOT_FOUND',
      message: 'Please complete the image upload first.',
      status: 404,
    })
  }
}

function requireAudit(auditId) {
  if (!currentAudit || currentAudit.audit_id !== auditId) {
    throw new ApiError({
      code: 'AUDIT_NOT_FOUND',
      message: 'The demonstration audit could not be found.',
      status: 404,
    })
  }
}

export async function mockHealthCheck() {
  await delay(MOCK_DELAYS.health)

  return demoResponse(healthResponse)
}

export async function mockGetUploadUrl(metadata) {
  validateImageMetadata(metadata)

  await delay(MOCK_DELAYS.uploadUrl)

  uploadCounter += 1

  const uploadId = `mock_upload_${uploadCounter}`

  const extension = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  }[metadata.content_type]

  const response = demoResponse(uploadResponse)

  response.upload_id = uploadId
  response.object_key =
    `mock/uploads/${uploadId}/room.${extension}`

  response.upload_url =
    `https://example.invalid/mock-upload/${uploadId}`

  response.headers = {
    'Content-Type': metadata.content_type,
  }

  pendingUploads.set(response.object_key, {
    uploadId,
    uploadUrl: response.upload_url,
    contentType: metadata.content_type,
    fileSize: metadata.file_size,
    expiresAt: Date.now() + response.expires_in * 1000,
  })

  return response
}

export async function mockUploadImage(
  uploadData,
  file,
  onProgress
) {
  if (!file || !uploadData?.object_key) {
    throw new ApiError({
      code: 'INVALID_FILE',
      message: 'Image or upload information is missing.',
      status: 400,
    })
  }

  validateImageMetadata({
    file_name: file.name,
    content_type: file.type,
    file_size: file.size,
  })

  const pending = pendingUploads.get(uploadData.object_key)

  if (
    !pending ||
    pending.uploadId !== uploadData.upload_id ||
    pending.uploadUrl !== uploadData.upload_url ||
    pending.contentType !== file.type ||
    pending.fileSize !== file.size
  ) {
    throw new ApiError({
      code: 'INVALID_UPLOAD',
      message: 'The demonstration upload information is invalid.',
      status: 400,
    })
  }

  if (Date.now() >= pending.expiresAt) {
    pendingUploads.delete(uploadData.object_key)

    throw new ApiError({
      code: 'UPLOAD_EXPIRED',
      message: 'The upload has expired. Please try again.',
      status: 403,
      retryable: true,
    })
  }

  for (const progress of [20, 40, 60, 80, 100]) {
    await delay(MOCK_DELAYS.upload / 5)

    if (typeof onProgress === 'function') {
      onProgress(progress)
    }
  }

  pendingUploads.delete(uploadData.object_key)
  completedUploads.add(uploadData.object_key)

  return {
    status: 'success',
    object_key: uploadData.object_key,
    is_mock: true,
    mock_notice: MOCK_NOTICE,
  }
}

export async function mockCreateAudit(payload) {
  requireUploadedImage(payload?.object_key)

  await delay(MOCK_DELAYS.audit)

  const response = demoResponse(auditResponse)

  response.object_key = payload.object_key

  response.image_access = {
    view_url: null,
    expires_in: 0,
  }

  response.limitations = [
    MOCK_NOTICE,
    ...response.limitations,
  ]

  currentAudit = cloneResponse(response)

  return response
}

export async function mockVerifyAudit(payload) {
  requireAudit(payload?.audit_id)

  const answers = payload?.answers

  if (!Array.isArray(answers) || answers.length !== 1) {
    throw new ApiError({
      code: 'INVALID_ANSWER',
      message: 'Please answer the demonstration question.',
      status: 400,
    })
  }

  const answer = answers[0]

  if (
    answer?.question_id !== 'question_001' ||
    !['yes', 'no', 'unknown'].includes(answer?.answer)
  ) {
    throw new ApiError({
      code: 'INVALID_ANSWER',
      message: 'The verification answer is invalid.',
      status: 400,
    })
  }

  await delay(MOCK_DELAYS.verify)

  if (answer.answer !== 'yes') {
    throw new ApiError({
      code: 'MOCK_SCENARIO_UNAVAILABLE',
      message:
        'The current demonstration fixture supports only the Yes answer. No real finding has been confirmed.',
      status: 422,
    })
  }

  const response = demoResponse(verifyResponse)

  response.limitations = [
    MOCK_NOTICE,
    ...response.limitations,
  ]

  const updatedHazards = new Map(
    response.updated_hazards.map((hazard) => [
      hazard.hazard_id,
      hazard,
    ])
  )

  currentAudit = {
    ...currentAudit,
    audit_status: response.audit_status,
    overall_risk: response.overall_risk,
    summary: cloneResponse(response.summary),
    hazards: currentAudit.hazards.map(
      (hazard) =>
        cloneResponse(
          updatedHazards.get(hazard.hazard_id) || hazard
        )
    ),
    clarification_questions: cloneResponse(
      response.remaining_questions
    ),
    updated_at: response.verified_at,
    limitations: [
      ...new Set([
        ...currentAudit.limitations,
        ...response.limitations,
      ]),
    ],
  }

  return response
}

export async function mockReassessAudit(payload) {
  requireAudit(payload?.audit_id)
  requireUploadedImage(payload?.object_key)

  if (payload.object_key === currentAudit.object_key) {
    throw new ApiError({
      code: 'INVALID_REASSESSMENT',
      message: 'Please upload a new image for reassessment.',
      status: 400,
    })
  }

  await delay(MOCK_DELAYS.reassess)

  const response = demoResponse(reassessResponse)

  response.comparison.before.object_key =
    currentAudit.object_key

  response.comparison.after.object_key =
    payload.object_key

  response.limitations = [
    MOCK_NOTICE,
    ...response.limitations,
  ]

  return response
}

export async function mockGetAudit(auditId) {
  await delay(MOCK_DELAYS.retrieve)

  if (auditId === reassessResponse.new_audit_id) {
    throw new ApiError({
      code: 'MOCK_REPORT_UNAVAILABLE',
      message:
        'The complete reassessed audit is not included in the current demonstration fixtures.',
      status: 404,
    })
  }

  requireAudit(auditId)

  return cloneResponse(currentAudit)
}

export async function mockApiError() {
  await delay(MOCK_DELAYS.error)

  throw normalizeApiError({
    response: {
      status: 400,
      data: cloneResponse(errorResponse),
    },
  })
}

export function resetMockService() {
  currentAudit = null
  uploadCounter = 0

  pendingUploads.clear()
  completedUploads.clear()
}

const mockService = {
  healthCheck: mockHealthCheck,
  getUploadUrl: mockGetUploadUrl,
  uploadImage: mockUploadImage,
  createAudit: mockCreateAudit,
  verifyAudit: mockVerifyAudit,
  reassessAudit: mockReassessAudit,
  getAudit: mockGetAudit,
  simulateError: mockApiError,
  reset: resetMockService,
}

export default mockService
