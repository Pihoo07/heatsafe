
export function isValidVerificationAnswer(
  question,
  answer
) {
  if (answer === undefined) {
    return false
  }

  const options = Array.isArray(question.options)
    ? question.options.map((option) => option.value)
    : []

  switch (question.answer_type) {
    case 'single_choice':
      return (
        typeof answer === 'string' &&
        options.includes(answer)
      )

    case 'multiple_choice':
      return (
        Array.isArray(answer) &&
        answer.length > 0 &&
        new Set(answer).size === answer.length &&
        answer.every(
          (value) =>
            typeof value === 'string' &&
            options.includes(value)
        )
      )

    case 'number':
      return (
        answer === null ||
        (
          typeof answer === 'number' &&
          Number.isFinite(answer)
        )
      )

    case 'boolean':
      return (
        answer === null ||
        typeof answer === 'boolean'
      )

    case 'text':
      return (
        typeof answer === 'string' &&
        answer.trim().length > 0
      )

    default:
      return false
  }
}

export function validateVerificationAnswers(
  questions,
  answers
) {
  const errors = {}

  for (const question of questions) {
    const answer = answers[question.question_id]

    if (
      answer === undefined &&
      question.required === false
    ) {
      continue
    }

    if (!isValidVerificationAnswer(question, answer)) {
      errors[question.question_id] =
        'Please provide a valid answer.'
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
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
      'Verification answers are incomplete or invalid.'
    )
  }

  const submittedAnswers = questions
    .filter(
      (question) =>
        answers[question.question_id] !== undefined
    )
    .map((question) => {
      const answer = answers[question.question_id]

      return {
        question_id: question.question_id,
        answer:
          question.answer_type === 'text'
            ? answer.trim()
            : answer,
      }
    })

  if (submittedAnswers.length === 0) {
    throw new Error(
      'Provide at least one answer before submitting.'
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
  const supportedRisks = [
    'critical',
    'high',
    'medium',
    'low',
    'undetermined',
    'no_hazards_detected',
  ]

  const supportedStatuses = [
    'completed',
    'awaiting_verification',
  ]

  if (
    response?.status !== 'success' ||
    response.audit_id !== report.audit_id ||
    !supportedRisks.includes(response.overall_risk) ||
    !supportedStatuses.includes(response.audit_status) ||
    !Array.isArray(response.updated_hazards) ||
    !Array.isArray(response.remaining_questions) ||
    !response.summary ||
    typeof response.summary !== 'object' ||
    Array.isArray(response.summary)
  ) {
    throw new Error(
      'Invalid verification response received.'
    )
  }

  const existingIds = new Set(
    report.hazards.map((hazard) => hazard.hazard_id)
  )

  const updatedIds = new Set()

  for (const hazard of response.updated_hazards) {
    if (
      !existingIds.has(hazard?.hazard_id) ||
      updatedIds.has(hazard.hazard_id) ||
      typeof hazard.title !== 'string' ||
      typeof hazard.severity !== 'string' ||
      !Array.isArray(hazard.recommendations)
    ) {
      throw new Error(
        'Invalid updated hazard received.'
      )
    }

    updatedIds.add(hazard.hazard_id)
  }

  return response
}
