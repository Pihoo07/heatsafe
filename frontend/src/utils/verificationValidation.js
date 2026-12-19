const SUPPORTED_ANSWERS = [
  'yes',
  'no',
  'unknown',
]

const SUPPORTED_RISKS = [
  'critical',
  'high',
  'medium',
  'low',
  'undetermined',
  'no_hazards_detected',
]

const SUPPORTED_AUDIT_STATUSES = [
  'completed',
  'awaiting_verification',
]

const SUPPORTED_SEVERITIES = [
  'critical',
  'high',
  'medium',
  'low',
]

const SUPPORTED_FINDING_STATUSES = [
  'unverified',
  'supported',
  'user_confirmed',
  'user_disputed',
  'resolved',
]

const SUMMARY_FIELDS = [
  'total_hazards',
  'critical',
  'high',
  'medium',
  'low',
  'pending_verification',
]

const VERIFICATION_SUMMARY_FIELDS = [
  'questions_answered',
  'hazards_confirmed',
  'hazards_disputed',
  'hazards_remaining_uncertain',
]

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0
}

function isValidSummary(summary, fields) {
  return (
    summary !== null &&
    typeof summary === 'object' &&
    !Array.isArray(summary) &&
    fields.every((field) =>
      isNonNegativeInteger(summary[field])
    )
  )
}

export function isValidVerificationAnswer(
  question,
  answer
) {
  if (
    !question ||
    question.answer_type !== 'single_choice' ||
    typeof answer !== 'string' ||
    !SUPPORTED_ANSWERS.includes(answer)
  ) {
    return false
  }

  const options = Array.isArray(question.options)
    ? question.options
    : []

  return options.some(
    (option) => option?.value === answer
  )
}

export function validateVerificationAnswers(
  questions,
  answers
) {
  const errors = {}

  let answeredCount = 0

  for (const question of questions) {
    const answer = answers[question.question_id]

    // Partial submissions are supported.
    // Unanswered questions remain pending.
    if (answer === undefined) {
      continue
    }

    if (!isValidVerificationAnswer(question, answer)) {
      errors[question.question_id] =
        'Please select a valid answer.'

      continue
    }

    answeredCount += 1
  }

  return {
    valid:
      Object.keys(errors).length === 0 &&
      answeredCount > 0,

    errors,

    answeredCount,
  }
}

export function createVerificationPayload(
  auditId,
  questions,
  answers
) {
  if (
    typeof auditId !== 'string' ||
    !auditId.trim()
  ) {
    throw new Error('A valid audit ID is required.')
  }

  const validation = validateVerificationAnswers(
    questions,
    answers
  )

  if (!validation.valid) {
    throw new Error(
      'Provide at least one valid verification answer.'
    )
  }

  const submittedAnswers = questions
    .filter(
      (question) =>
        answers[question.question_id] !== undefined
    )
    .map((question) => ({
      question_id: question.question_id,

      answer: answers[question.question_id],
    }))

  const submittedIds = new Set(
    submittedAnswers.map(
      (answer) => answer.question_id
    )
  )

  if (
    submittedIds.size !== submittedAnswers.length
  ) {
    throw new Error(
      'Duplicate verification questions are not allowed.'
    )
  }

  return {
    audit_id: auditId,
    answers: submittedAnswers,
  }
}

export function validateVerificationResponse(
  response,
  report
) {
  if (
    !report ||
    !Array.isArray(report.hazards) ||
    response?.status !== 'success' ||
    response.audit_id !== report.audit_id ||
    !SUPPORTED_RISKS.includes(
      response.overall_risk
    ) ||
    !SUPPORTED_AUDIT_STATUSES.includes(
      response.audit_status
    ) ||
    !Array.isArray(response.updated_hazards) ||
    !Array.isArray(response.remaining_questions) ||
    !isValidSummary(
      response.summary,
      SUMMARY_FIELDS
    ) ||
    !isValidSummary(
      response.verification_summary,
      VERIFICATION_SUMMARY_FIELDS
    )
  ) {
    throw new Error(
      'Invalid verification response received.'
    )
  }

  const summary = response.summary

  const severityTotal =
    summary.critical +
    summary.high +
    summary.medium +
    summary.low

  if (
    severityTotal !== summary.total_hazards ||
    summary.pending_verification >
      summary.total_hazards
  ) {
    throw new Error(
      'Invalid verification hazard summary received.'
    )
  }

  const existingHazards = new Map(
    report.hazards.map((hazard) => [
      hazard.hazard_id,
      hazard,
    ])
  )

  const updatedIds = new Set()

  for (const hazard of response.updated_hazards) {
    const existingHazard = existingHazards.get(
      hazard?.hazard_id
    )

    if (
      !existingHazard ||
      updatedIds.has(hazard.hazard_id) ||
      typeof hazard.title !== 'string' ||
      !SUPPORTED_SEVERITIES.includes(
        hazard.severity
      ) ||
      !SUPPORTED_FINDING_STATUSES.includes(
        hazard.finding_status
      ) ||
      typeof hazard.verification_required !==
        'boolean' ||
      !Array.isArray(hazard.evidence) ||
      !Array.isArray(hazard.recommendations)
    ) {
      throw new Error(
        'Invalid updated hazard received.'
      )
    }

    // Verification alone must not change severity
    // or mark an unresolved hazard as resolved.
    if (
      hazard.severity !== existingHazard.severity ||
      (
        existingHazard.finding_status !== 'resolved' &&
        hazard.finding_status === 'resolved'
      )
    ) {
      throw new Error(
        'Verification returned an unsupported hazard change.'
      )
    }

    updatedIds.add(hazard.hazard_id)
  }

  const remainingQuestionIds = new Set()

  for (const question of response.remaining_questions) {
    if (
      typeof question?.question_id !== 'string' ||
      !question.question_id.trim() ||
      remainingQuestionIds.has(
        question.question_id
      ) ||
      !existingHazards.has(question.hazard_id) ||
      typeof question.question !== 'string' ||
      question.answer_type !== 'single_choice' ||
      typeof question.required !== 'boolean' ||
      !Array.isArray(question.options) ||
      question.options.length === 0 ||
      !question.options.every(
        (option) =>
          SUPPORTED_ANSWERS.includes(
            option?.value
          ) &&
          typeof option.label === 'string'
      )
    ) {
      throw new Error(
        'Invalid remaining clarification question received.'
      )
    }

    remainingQuestionIds.add(
      question.question_id
    )
  }

  const hasRequiredQuestions =
    response.remaining_questions.some(
      (question) => question.required === true
    )

  if (
    (
      response.audit_status === 'completed' &&
      hasRequiredQuestions
    ) ||
    (
      response.audit_status ===
        'awaiting_verification' &&
      !hasRequiredQuestions
    )
  ) {
    throw new Error(
      'Verification status does not match the remaining questions.'
    )
  }

  return response
}
