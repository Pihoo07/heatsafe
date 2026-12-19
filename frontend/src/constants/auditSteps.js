
export const AUDIT_STEPS = [
  {
    id: 'upload',
    step: 1,
    title: 'Upload Room Image',
    shortTitle: 'Upload',
    description:
      'Upload a photograph of your room.',
    path: '/audit',
  },
  {
    id: 'details',
    step: 2,
    title: 'Safety Details',
    shortTitle: 'Details',
    description:
      'Provide heating, electrical and ventilation information.',
    path: '/audit/details',
  },
  {
    id: 'analyzing',
    step: 3,
    title: 'AI Analysis',
    shortTitle: 'Analysis',
    description:
      'Analyze the room image and reported safety information.',
    path: '/audit/analyzing',
  },
  {
    id: 'results',
    step: 4,
    title: 'Audit Results',
    shortTitle: 'Results',
    description:
      'Review potential hazards and electrical load analysis.',
    path: '/audit/results',
  },
  {
    id: 'verify',
    step: 5,
    title: 'Verify Findings',
    shortTitle: 'Verify',
    description:
      'Provide clarification for uncertain findings.',
    path: '/audit/verify',
  },
  {
    id: 'actions',
    step: 6,
    title: 'Corrective Actions',
    shortTitle: 'Actions',
    description:
      'Review recommendations and report corrective changes.',
    path: '/audit/actions',
  },
  {
    id: 'reassess',
    step: 7,
    title: 'Reassessment',
    shortTitle: 'Reassess',
    description:
      'Submit updated room conditions for reassessment.',
    path: '/audit/reassess',
  },
  {
    id: 'comparison',
    step: 8,
    title: 'Safety Comparison',
    shortTitle: 'Compare',
    description:
      'Compare previous and updated safety findings.',
    path: '/audit/comparison',
  },
]

export const TOTAL_AUDIT_STEPS = AUDIT_STEPS.length

export function getAuditStepByPath(pathname) {
  const normalizedPath =
    pathname.replace(/\/+$/, '') || '/'

  return (
    AUDIT_STEPS.find(
      (step) => step.path === normalizedPath
    ) || null
  )
}

export function getAuditStepById(id) {
  return (
    AUDIT_STEPS.find(
      (step) => step.id === id
    ) || null
  )
}

export function getAuditStepNumber(pathname) {
  return getAuditStepByPath(pathname)?.step || 0
}
