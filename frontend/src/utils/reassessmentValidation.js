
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

const supportedComparisonStatuses = [
  'addressed',
  'remaining',
  'new',
  'uncertain',
]

export function createReassessmentPayload({
  report,
  objectKey,
  questionnaire,
  correctiveActions = [],
}) {
  if (!report?.audit_id) {
    throw new Error(
      'The original audit is unavailable.'
    )
  }

  if (
    typeof objectKey !== 'string' ||
    !objectKey.trim() ||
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

  const validatedActions = correctiveActions.map(
    (action) => {
      if (
        !hazardIds.has(action.hazard_id) ||
        actionIds.has(action.hazard_id) ||
        typeof action.action_taken !== 'string' ||
        !action.action_taken.trim()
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
    response?.status !== 'success' ||
    typeof response.reassessment_id !== 'string' ||
    !response.reassessment_id ||
    response.original_audit_id !==
      originalReport.audit_id ||
    typeof response.new_audit_id !== 'string' ||
    !response.new_audit_id ||
    response.new_audit_id === originalReport.audit_id ||
    !comparison?.before ||
    !comparison?.after ||
    !comparison?.changes ||
    !Array.isArray(response.hazard_comparison)
  ) {
    throw new Error(
      'Invalid reassessment response received.'
    )
  }

  if (
    comparison.before.audit_id !==
      originalReport.audit_id ||
    comparison.after.audit_id !==
      response.new_audit_id
  ) {
    throw new Error(
      'Reassessment audit identifiers do not match.'
    )
  }

  if (
    comparison.before.object_key !==
      originalReport.object_key ||
    comparison.after.object_key !== objectKey
  ) {
    throw new Error(
      'Reassessment image references do not match.'
    )
  }

  for (const summary of [
    comparison.before,
    comparison.after,
  ]) {
    if (!supportedRisks.includes(summary.overall_risk)) {
      throw new Error(
        'Invalid reassessment risk level.'
      )
    }

    for (const field of [
      'total_hazards',
      'critical',
      'high',
      'medium',
      'low',
    ]) {
      if (
        !Number.isInteger(summary[field]) ||
        summary[field] < 0
      ) {
        throw new Error(
          'Invalid reassessment hazard counts.'
        )
      }
    }
  }

  if (
    !supportedTrends.includes(
      comparison.changes.risk_trend
    )
  ) {
    throw new Error(
      'Invalid reassessment risk trend.'
    )
  }

  for (const field of [
    'addressed_hazards',
    'remaining_hazards',
    'new_hazards',
    'uncertain_hazards',
  ]) {
    if (
      !Number.isInteger(comparison.changes[field]) ||
      comparison.changes[field] < 0
    ) {
      throw new Error(
        'Invalid comparison summary.'
      )
    }
  }

  if (
    !Number.isInteger(
      comparison.changes.hazard_count_change
    )
  ) {
    throw new Error(
      'Invalid hazard count change.'
    )
  }

  for (const hazard of response.hazard_comparison) {
    if (
      !supportedComparisonStatuses.includes(
        hazard.comparison_status
      )
    ) {
      throw new Error(
        'Invalid hazard comparison status.'
      )
    }
  }

  return response
}

export function validateReassessedAudit(
  report,
  result
) {
  if (
    report?.status !== 'success' ||
    report.audit_id !== result.new_audit_id ||
    report.object_key !==
      result.comparison.after.object_key ||
    !supportedRisks.includes(report.overall_risk) ||
    !Array.isArray(report.hazards) ||
    !Array.isArray(report.clarification_questions) ||
    !report.summary
  ) {
    throw new Error(
      'Invalid updated audit report received.'
    )
  }

  return report
}
