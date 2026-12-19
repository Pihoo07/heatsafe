
import {
  Navigate,
  Outlet,
  useLocation,
} from 'react-router-dom'

import useAudit from '../../hooks/useAudit.js'

import {
  getAuditStepByPath,
} from '../../constants/auditSteps.js'

import {
  validateQuestionnaire,
} from '../../utils/questionnaireValidation.js'

export default function AuditRouteGuard() {
  const location = useLocation()

  const { auditState } = useAudit()

  const activeStep = getAuditStepByPath(
    location.pathname
  )

  const stepId = activeStep?.id

  const hasUploadedImage = Boolean(
    auditState.imageFile &&
    auditState.uploadId &&
    auditState.objectKey
  )

  const hasQuestionnaire =
    validateQuestionnaire(
      auditState.questionnaire
    ).valid

  const hasAudit = Boolean(
    auditState.auditId &&
    auditState.initialAudit &&
    auditState.currentAudit
  )

  const hasReassessment = Boolean(
    auditState.reassessmentResult
  )

  let redirectPath = null

  switch (stepId) {
    case 'upload':
      break

    case 'details':
      if (!hasUploadedImage) {
        redirectPath = '/audit'
      }
      break

    case 'analyzing':
      if (!hasUploadedImage) {
        redirectPath = '/audit'
      } else if (!hasQuestionnaire) {
        redirectPath = '/audit/details'
      }
      break

    case 'results':
    case 'verify':
    case 'actions':
    case 'reassess':
    case 'comparison':
      if (!hasAudit) {
        redirectPath = hasUploadedImage
          ? '/audit/details'
          : '/audit'
      } else if (
        stepId === 'comparison' &&
        !hasReassessment
      ) {
        redirectPath = '/audit/reassess'
      }
      break

    default:
      break
  }

  if (redirectPath) {
    return (
      <Navigate
        to={redirectPath}
        replace
        state={{
          redirectedFrom: location.pathname,
          reason: 'AUDIT_PREREQUISITES_REQUIRED',
        }}
      />
    )
  }

  return <Outlet />
}
