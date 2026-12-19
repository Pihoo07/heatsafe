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
let sessionGeneration = 0
let auditRevision = 0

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

function assertSession(generation) {
  if (generation !== sessionGeneration) {
    throw new ApiError({
      code: 'REQUEST_CANCELLED',
      message: 'The demonstration session has changed.',
      retryable: false,
    })
  }
}

function assertAuditRevision(revision) {
  if (revision !== auditRevision) {
    throw new ApiError({
      code: 'AUDIT_CONFLICT',
      message:
        'The demonstration audit has changed. Please try again.',
      status: 409,
      retryable: true,
    })
  }
}

function mergeUniqueValues(...arrays) {
  return [
    ...new Set(
      arrays.flatMap((array) =>
        Array.isArray(array) ? array : []
      )
    ),
  ]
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

function invalidAnswer(message) {
  return new ApiError({
    code: 'INVALID_ANSWER',
    message,
    status: 400,
    retryable: false,
  })
}

function validateVerificationAnswers(answers, questions) {
  if (!Array.isArray(answers) || answers.length === 0) {
    throw invalidAnswer(
      'Please answer at least one verification question.'
    )
  }

  const questionMap = new Map(
    questions.map((question) => [
      question.question_id,
      question,
    ])
  )

  const seenQuestionIds = new Set()

  return answers.map((answer) => {
    const questionId = answer?.question_id
    const answerValue = answer?.answer

    if (seenQuestionIds.has(questionId)) {
      throw invalidAnswer(
        'Duplicate verification answers are not allowed.'
      )
    }

    const question = questionMap.get(questionId)

    if (!question) {
      throw invalidAnswer(
        'One or more verification questions are invalid or no longer pending.'
      )
    }

    if (
      question.answer_type !== 'single_choice' ||
      typeof answerValue !== 'string' ||
      !['yes', 'no', 'unknown'].includes(answerValue) ||
      !question.options?.some(
        (option) => option.value === answerValue
      )
    ) {
      throw invalidAnswer(
        'One or more verification answers are invalid.'
      )
    }

    seenQuestionIds.add(questionId)

    return {
      question: cloneResponse(question),
      answer: answerValue,
    }
  })
}

function createVerifiedHazard(
  hazard,
  question,
  answer
) {
  const updatedHazard = cloneResponse(hazard)

  if (answer === 'yes') {
    const fixtureHazard = verifyResponse.updated_hazards.find(
      (item) => item.hazard_id === hazard.hazard_id
    )

    if (fixtureHazard) {
      updatedHazard.description =
        fixtureHazard.description

      updatedHazard.confidence =
        fixtureHazard.confidence

      updatedHazard.evidence = mergeUniqueValues(
        hazard.evidence,
        fixtureHazard.evidence
      )
    } else {
      updatedHazard.evidence = mergeUniqueValues(
        hazard.evidence,
        [
          `User confirms the finding in clarification question ${question.question_id}.`,
        ]
      )
    }

    updatedHazard.source = 'combined'
    updatedHazard.finding_status = 'user_confirmed'
    updatedHazard.verification_required = false
  }

  if (answer === 'no') {
    updatedHazard.evidence = mergeUniqueValues(
      hazard.evidence,
      [
        `User disputes the finding in clarification question ${question.question_id}.`,
      ]
    )

    updatedHazard.source = 'combined'
    updatedHazard.finding_status = 'user_disputed'
    updatedHazard.verification_required = false
  }

  if (answer === 'unknown') {
    updatedHazard.evidence = mergeUniqueValues(
      hazard.evidence,
      [
        `User is unsure about clarification question ${question.question_id}.`,
      ]
    )

    updatedHazard.finding_status = 'unverified'
    updatedHazard.verification_required = true
  }

  // Verification must not reduce severity or remove
  // existing safety recommendations.
  updatedHazard.severity = hazard.severity

  updatedHazard.recommendations = cloneResponse(
    hazard.recommendations
  )

  return updatedHazard
}

function calculateHazardSummary(hazards) {
  const activeHazards = hazards.filter(
    (hazard) => hazard.finding_status !== 'resolved'
  )

  return {
    total_hazards: activeHazards.length,
    critical: activeHazards.filter(
      (hazard) => hazard.severity === 'critical'
    ).length,
    high: activeHazards.filter(
      (hazard) => hazard.severity === 'high'
    ).length,
    medium: activeHazards.filter(
      (hazard) => hazard.severity === 'medium'
    ).length,
    low: activeHazards.filter(
      (hazard) => hazard.severity === 'low'
    ).length,
    pending_verification: activeHazards.filter(
      (hazard) => hazard.verification_required === true
    ).length,
  }
}

export async function mockHealthCheck() {
  await delay(MOCK_DELAYS.health)

  return demoResponse(healthResponse)
}

export async function mockGetUploadUrl(metadata) {
  validateImageMetadata(metadata)

  const generation = sessionGeneration

  await delay(MOCK_DELAYS.uploadUrl)

  assertSession(generation)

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
  const generation = sessionGeneration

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

    assertSession(generation)

    if (typeof onProgress === 'function') {
      onProgress(progress)
    }
  }

  assertSession(generation)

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

  const generation = sessionGeneration
  const revision = auditRevision

  await delay(MOCK_DELAYS.audit)

  assertSession(generation)
  assertAuditRevision(revision)

  const response = demoResponse(auditResponse)

  response.object_key = payload.object_key

  // The mock image URL must never be requested.
  response.image_access = {
    view_url: null,
    expires_in: 0,
  }

  response.limitations = mergeUniqueValues(
    [MOCK_NOTICE],
    response.limitations
  )

  response.reassessment_history = []

  currentAudit = cloneResponse(response)

  auditRevision += 1

  return response
}

export async function mockVerifyAudit(payload) {
  requireAudit(payload?.audit_id)

  const generation = sessionGeneration
  const revision = auditRevision

  const questions = cloneResponse(
    currentAudit.clarification_questions || []
  )

  const validatedAnswers = validateVerificationAnswers(
    payload?.answers,
    questions
  )

  await delay(MOCK_DELAYS.verify)

  assertSession(generation)
  assertAuditRevision(revision)

  requireAudit(payload.audit_id)

  const updatedHazards = new Map()

  const answeredQuestionIds = new Set()

  const hazards = cloneResponse(currentAudit.hazards)

  for (const item of validatedAnswers) {
    const { question, answer } = item

    const hazardIndex = hazards.findIndex(
      (hazard) => hazard.hazard_id === question.hazard_id
    )

    if (hazardIndex === -1) {
      throw invalidAnswer(
        'A verification question references an unavailable finding.'
      )
    }

    const updatedHazard = createVerifiedHazard(
      hazards[hazardIndex],
      question,
      answer
    )

    hazards[hazardIndex] = updatedHazard

    updatedHazards.set(
      updatedHazard.hazard_id,
      updatedHazard
    )

    if (answer !== 'unknown') {
      answeredQuestionIds.add(question.question_id)
    }
  }

  const remainingQuestions = questions.filter(
    (question) =>
      !answeredQuestionIds.has(question.question_id)
  )

  const remainingHazardIds = new Set(
    remainingQuestions.map(
      (question) => question.hazard_id
    )
  )

  for (const hazard of hazards) {
    if (
      updatedHazards.has(hazard.hazard_id) &&
      remainingHazardIds.has(hazard.hazard_id)
    ) {
      hazard.verification_required = true

      updatedHazards.set(
        hazard.hazard_id,
        hazard
      )
    }
  }

  const changedHazards = [
    ...updatedHazards.values(),
  ]

  const summary = calculateHazardSummary(hazards)

  const auditStatus = remainingQuestions.some(
    (question) => question.required === true
  )
    ? 'awaiting_verification'
    : 'completed'

  const response = demoResponse(verifyResponse)

  response.audit_id = currentAudit.audit_id

  response.audit_status = auditStatus

  response.verified_at = new Date().toISOString()

  // Verification does not reduce the existing risk level.
  response.overall_risk = currentAudit.overall_risk

  response.verification_summary = {
    questions_answered: validatedAnswers.length,

    hazards_confirmed: changedHazards.filter(
      (hazard) =>
        hazard.finding_status === 'user_confirmed' &&
        !hazard.verification_required
    ).length,

    hazards_disputed: changedHazards.filter(
      (hazard) =>
        hazard.finding_status === 'user_disputed' &&
        !hazard.verification_required
    ).length,

    hazards_remaining_uncertain:
      summary.pending_verification,
  }

  response.summary = summary

  response.updated_hazards = cloneResponse(
    changedHazards
  )

  response.remaining_questions = cloneResponse(
    remainingQuestions
  )

  response.limitations = mergeUniqueValues(
    [MOCK_NOTICE],
    response.limitations
  )

  currentAudit = {
    ...currentAudit,

    audit_status: response.audit_status,

    overall_risk: response.overall_risk,

    summary: cloneResponse(response.summary),

    hazards: cloneResponse(hazards),

    clarification_questions: cloneResponse(
      response.remaining_questions
    ),

    updated_at: response.verified_at,

    limitations: mergeUniqueValues(
      currentAudit.limitations,
      response.limitations
    ),
  }

  auditRevision += 1

  return response
}

export async function mockReassessAudit(payload) {
  requireAudit(payload?.audit_id)
  requireUploadedImage(payload?.object_key)

  const generation = sessionGeneration
  const revision = auditRevision

  if (payload.object_key === currentAudit.object_key) {
    throw new ApiError({
      code: 'INVALID_REASSESSMENT',
      message: 'Please upload a new image for reassessment.',
      status: 400,
    })
  }

  if (!Array.isArray(payload.corrective_actions)) {
    throw new ApiError({
      code: 'INVALID_REASSESSMENT',
      message: 'Corrective actions must be provided as an array.',
      status: 400,
    })
  }

  const validHazardIds = new Set(
    currentAudit.hazards.map(
      (hazard) => hazard.hazard_id
    )
  )

  for (const action of payload.corrective_actions) {
    if (
      !validHazardIds.has(action?.hazard_id) ||
      typeof action?.action_taken !== 'string' ||
      !action.action_taken.trim()
    ) {
      throw new ApiError({
        code: 'INVALID_REASSESSMENT',
        message: 'One or more corrective actions are invalid.',
        status: 400,
      })
    }
  }

  await delay(MOCK_DELAYS.reassess)

  assertSession(generation)
  assertAuditRevision(revision)

  requireAudit(payload.audit_id)

  const response = demoResponse(reassessResponse)

  response.original_audit_id = currentAudit.audit_id

  response.comparison.before = {
    ...response.comparison.before,

    audit_id: currentAudit.audit_id,

    object_key: currentAudit.object_key,

    overall_risk: currentAudit.overall_risk,

    total_hazards: currentAudit.summary.total_hazards,

    critical: currentAudit.summary.critical,

    high: currentAudit.summary.high,

    medium: currentAudit.summary.medium,

    low: currentAudit.summary.low,
  }

  response.comparison.after.object_key =
    payload.object_key

  response.comparison.changes.hazard_count_change =
    response.comparison.after.total_hazards -
    response.comparison.before.total_hazards

  // Preserve the conservative comparison fixture.
  // Do not infer resolution from reported actions.
  response.limitations = mergeUniqueValues(
    [MOCK_NOTICE],
    response.limitations
  )

  const historyEntry = {
    reassessment_id: response.reassessment_id,

    new_audit_id: response.new_audit_id,

    created_at: response.created_at,

    risk_trend: response.comparison.changes.risk_trend,
  }

  const existingHistory =
    currentAudit.reassessment_history || []

  currentAudit = {
    ...currentAudit,

    reassessment_history: [
      ...existingHistory.filter(
        (entry) =>
          entry.reassessment_id !==
          historyEntry.reassessment_id
      ),
      historyEntry,
    ].slice(-50),
  }

  auditRevision += 1

  return response
}

export async function mockGetAudit(auditId) {
  const generation = sessionGeneration

  await delay(MOCK_DELAYS.retrieve)

  assertSession(generation)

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
  sessionGeneration += 1
  auditRevision += 1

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
