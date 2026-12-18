
import {
  Navigate,
  Outlet,
  useLocation,
} from 'react-router-dom'

import useAudit from '../../hooks/useAudit.js'

import {
  getAuditStepByPath,
} from '../../constants/auditSteps.js'

export default function AuditRouteGuard() {
  const { pathname } = useLocation()

  const { auditState } = useAudit()

  const activeStep = getAuditStepByPath(pathname)

  const stepId = activeStep?.id

  const hasImage = Boolean(
    auditState.imageFile
  )

  const hasUploadedImage = Boolean(
    auditState.objectKey
  )

  const hasQuestionnaire = Boolean(
    auditState.questionnaire?.heating_devices
      ?.length > 0
  )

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
      if (!hasImage) {
        redirectPath = '/audit'
      }
      break

    case 'analyzing':
      if (!hasImage) {
        redirectPath = '/audit'
      } else if (
        !hasUploadedImage ||
        !hasQuestionnaire
      ) {
        redirectPath = '/audit/details'
      }
      break

    case 'results':
    case 'verify':
    case 'actions':
    case 'reassess':
    case 'comparison':
      if (!hasAudit) {
        redirectPath = hasImage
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
          redirectedFrom: pathname,
          reason: 'AUDIT_PREREQUISITES_REQUIRED',
        }}
      />
    )
  }

  return <Outlet />
}
