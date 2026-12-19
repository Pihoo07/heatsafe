import {
  createAuditPayload,
} from './questionnaireValidation.js'

const supportedRisks = [
  'critical',
  'high',
  'medium',
  'low',
  'undetermined',
  'no_hazards_detected',
]

const supportedTrends = [
  'improved',
  'unchanged',
  'worsened',
  'undetermined',
]

const supportedAuditStatuses = [
  'awaiting_verification',
  'completed',
  'reassessed',
]

const supportedComparisonStatuses = [
  'addressed',
  'remaining',
  'new',
  'uncertain',
]

const supportedSeverities = [
  'critical',
  'high',
  'medium',
  'low',
]

const supportedFindingStatuses = [
  'unverified',
  'supported',
  'user_confirmed',
  'user_disputed',
  'resolved',
]

const severityFields = [
  'critical',
  'high',
  'medium',
  'low',
]

const comparisonCountFields = {
  addressed: 'addressed_hazards',
  remaining: 'remaining_hazards',
  new: 'new_hazards',
  uncertain: 'uncertain_hazards',
}

function isNonEmptyString(value) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0
  )
}

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0
}

function validateHazardCounts(summary) {
  if (
    !summary ||
    typeof summary !== 'object' ||
    Array.isArray(summary)
  ) {
    throw new Error(
      'Invalid hazard summary received.'
    )
  }

  for (const field of [
    'total_hazards',
    ...severityFields,
  ]) {
    if (!isNonNegativeInteger(summary[field])) {
      throw new Error(
        'Invalid hazard counts received.'
      )
    }
  }

  const severityTotal = severityFields.reduce(
    (total, field) => total + summary[field],
    0
  )

  if (severityTotal !== summary.total_hazards) {
    throw new Error(
      'Hazard severity counts do not match the total.'
    )
  }
}

export function createReassessmentPayload({
  report,
  objectKey,
  questionnaire,
  correctiveActions = [],
}) {
  if (
    !isNonEmptyString(report?.audit_id) ||
    !isNonEmptyString(report?.object_key) ||
    !Array.isArray(report?.hazards)
  ) {
    throw new Error(
      'The original audit is unavailable.'
    )
  }

  if (
    !isNonEmptyString(objectKey) ||
    objectKey === report.object_key
  ) {
    throw new Error(
      'A separate updated room image is required.'
    )
  }

  const auditPayload = createAuditPayload(
    objectKey,
    questionnaire
  )

  const hazardIds = new Set(
    report.hazards.map(
      (hazard) => hazard.hazard_id
    )
  )

  const actionIds = new Set()

  if (!Array.isArray(correctiveActions)) {
    throw new Error(
      'Invalid corrective action records.'
    )
  }

  // Corrective actions are optional.
  // Recording an action does not resolve a hazard.
  const validatedActions = correctiveActions.map(
    (action) => {
      if (
        !action ||
        !hazardIds.has(action.hazard_id) ||
        actionIds.has(action.hazard_id) ||
        !isNonEmptyString(action.action_taken)
      ) {
        throw new Error(
          'Invalid corrective action record.'
        )
      }

      actionIds.add(action.hazard_id)

      return {
        hazard_id: action.hazard_id,
        action_taken: action.action_taken.trim(),
      }
    }
  )

  return {
    audit_id: report.audit_id,
    ...auditPayload,
    corrective_actions: validatedActions,
  }
}

export function validateReassessmentResponse(
  response,
  originalReport,
  objectKey
) {
  const comparison = response?.comparison

  if (
    !originalReport ||
    !Array.isArray(originalReport.hazards) ||
    response?.status !== 'success' ||
    !isNonEmptyString(response.reassessment_id) ||
    response.original_audit_id !==
      originalReport.audit_id ||
    !isNonEmptyString(response.new_audit_id) ||
    response.new_audit_id === originalReport.audit_id ||
    !supportedAuditStatuses.includes(
      response.audit_status
    ) ||
    !comparison?.before ||
    !comparison?.after ||
    !comparison?.changes ||
    !Array.isArray(response.hazard_comparison)
  ) {
    throw new Error(
      'Invalid reassessment response received.'
    )
  }

  const { before, after, changes } = comparison

  // Validate original and new audit identities.
  if (
    before.audit_id !== originalReport.audit_id ||
    after.audit_id !== response.new_audit_id
  ) {
    throw new Error(
      'Reassessment audit identifiers do not match.'
    )
  }

  // Validate the exact image references.
  if (
    !isNonEmptyString(objectKey) ||
    before.object_key !== originalReport.object_key ||
    after.object_key !== objectKey ||
    before.object_key === after.object_key
  ) {
    throw new Error(
      'Reassessment image references do not match.'
    )
  }

  // Validate before and after risk snapshots.
  for (const summary of [before, after]) {
    if (
      !supportedRisks.includes(
        summary.overall_risk
      )
    ) {
      throw new Error(
        'Invalid reassessment risk level.'
      )
    }

    validateHazardCounts(summary)
  }

  if (
    !supportedTrends.includes(
      changes.risk_trend
    )
  ) {
    throw new Error(
      'Invalid reassessment risk trend.'
    )
  }

  for (const field of Object.values(
    comparisonCountFields
  )) {
    if (!isNonNegativeInteger(changes[field])) {
      throw new Error(
        'Invalid comparison summary.'
      )
    }
  }

  const expectedHazardCountChange =
    after.total_hazards - before.total_hazards

  if (
    !Number.isInteger(changes.hazard_count_change) ||
    changes.hazard_count_change !==
      expectedHazardCountChange
  ) {
    throw new Error(
      'Invalid hazard count change.'
    )
  }

  // Validate individual comparison records.
  const originalHazardIds = new Set(
    originalReport.hazards.map(
      (hazard) => hazard.hazard_id
    )
  )

  const comparisonCounts = {
    addressed: 0,
    remaining: 0,
    new: 0,
    uncertain: 0,
  }

  for (const hazard of response.hazard_comparison) {
    if (
      !hazard ||
      !supportedComparisonStatuses.includes(
        hazard.comparison_status
      )
    ) {
      throw new Error(
        'Invalid hazard comparison status.'
      )
    }

    const status = hazard.comparison_status

    const previousId = hazard.previous_hazard_id
    const currentId = hazard.current_hazard_id

    if (
      previousId != null &&
      !originalHazardIds.has(previousId)
    ) {
      throw new Error(
        'Unknown original hazard reference.'
      )
    }

    if (
      currentId != null &&
      !isNonEmptyString(currentId)
    ) {
      throw new Error(
        'Invalid current hazard reference.'
      )
    }

    if (
      previousId != null &&
      currentId != null &&
      previousId === currentId
    ) {
      throw new Error(
        'Original and current hazard identifiers must be separate.'
      )
    }

    if (
      previousId == null &&
      currentId == null
    ) {
      throw new Error(
        'Missing hazard comparison references.'
      )
    }

    if (
      status === 'new' &&
      (
        previousId != null ||
        !isNonEmptyString(currentId)
      )
    ) {
      throw new Error(
        'Invalid new hazard comparison.'
      )
    }

    if (
      status === 'addressed' &&
      !isNonEmptyString(previousId)
    ) {
      throw new Error(
        'Invalid addressed hazard comparison.'
      )
    }

    if (
      status === 'remaining' &&
      (
        !isNonEmptyString(previousId) ||
        !isNonEmptyString(currentId)
      )
    ) {
      throw new Error(
        'Invalid remaining hazard comparison.'
      )
    }

    comparisonCounts[status] += 1
  }

  // Ensure comparison totals match actual records.
  for (const status of supportedComparisonStatuses) {
    const field = comparisonCountFields[status]

    if (
      changes[field] !== comparisonCounts[status]
    ) {
      throw new Error(
        'Hazard comparison counts do not match the comparison records.'
      )
    }
  }

  // Uncertain comparisons must not produce a
  // definitive risk trend.
  const requiresUndeterminedTrend =
    changes.uncertain_hazards > 0 ||
    before.overall_risk === 'undetermined' ||
    after.overall_risk === 'undetermined' ||
    originalReport.audit_status ===
      'awaiting_verification' ||
    response.audit_status ===
      'awaiting_verification'

  if (
    requiresUndeterminedTrend &&
    changes.risk_trend !== 'undetermined'
  ) {
    throw new Error(
      'A definitive risk trend cannot be established while assessment uncertainty remains.'
    )
  }

  return response
}

export function validateReassessedAudit(
  report,
  result
) {
  if (
    !result?.comparison?.after ||
    report?.status !== 'success' ||
    report.audit_id !== result.new_audit_id ||
    report.object_key !==
      result.comparison.after.object_key ||
    !supportedRisks.includes(report.overall_risk) ||
    !supportedAuditStatuses.includes(
      report.audit_status
    ) ||
    !Array.isArray(report.hazards) ||
    !Array.isArray(report.clarification_questions)
  ) {
    throw new Error(
      'Invalid updated audit report received.'
    )
  }

  validateHazardCounts(report.summary)

  if (
    !isNonNegativeInteger(
      report.summary.pending_verification
    ) ||
    report.summary.pending_verification >
      report.summary.total_hazards
  ) {
    throw new Error(
      'Invalid pending verification count.'
    )
  }

  const hazardIds = new Set()

  for (const hazard of report.hazards) {
    if (
      !isNonEmptyString(hazard?.hazard_id) ||
      hazardIds.has(hazard.hazard_id) ||
      !isNonEmptyString(hazard.title) ||
      !supportedSeverities.includes(
        hazard.severity
      ) ||
      !supportedFindingStatuses.includes(
        hazard.finding_status
      ) ||
      typeof hazard.verification_required !==
        'boolean' ||
      !Array.isArray(hazard.recommendations)
    ) {
      throw new Error(
        'Invalid reassessed hazard received.'
      )
    }

    hazardIds.add(hazard.hazard_id)
  }

  const questionIds = new Set()

  for (const question of report.clarification_questions) {
    if (
      !isNonEmptyString(question?.question_id) ||
      questionIds.has(question.question_id) ||
      !hazardIds.has(question.hazard_id) ||
      !isNonEmptyString(question.question) ||
      question.answer_type !== 'single_choice' ||
      typeof question.required !== 'boolean' ||
      !Array.isArray(question.options) ||
      question.options.length === 0 ||
      !question.options.every(
        (option) =>
          ['yes', 'no', 'unknown'].includes(
            option?.value
          ) &&
          isNonEmptyString(option.label)
      )
    ) {
      throw new Error(
        'Invalid reassessed clarification question.'
      )
    }

    questionIds.add(question.question_id)
  }

  return report
}
