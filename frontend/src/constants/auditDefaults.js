
export function createDefaultQuestionnaire() {
  return {
    room: {
      room_type: 'unknown',
      room_size: 'unknown',
    },

    heating_devices: [],

    electrical: {
      supply_voltage: null,
      connections: [],
    },

    ventilation: {
      windows_present: null,
      windows_open: null,
      exhaust_fan_present: null,
      room_closed_during_heating: null,
      carbon_monoxide_alarm_present: null,
    },
  }
}

export function createInitialAuditState() {
  return {
    // Original room image
    imageFile: null,
    uploadId: null,
    objectKey: null,

    // User-provided safety information
    questionnaire: createDefaultQuestionnaire(),

    // Initial audit
    auditId: null,
    initialAudit: null,
    currentAudit: null,

    // Hazard verification
    verificationAnswers: [],
    verificationResult: null,

    // User-reported corrective actions
    correctiveActions: [],

    // Reassessment
    reassessmentImageFile: null,
    reassessmentObjectKey: null,
    reassessmentQuestionnaire: null,
    reassessmentResult: null,
    reassessedAudit: null,

    // Application state
    isLoading: false,
    error: null,
  }
}
