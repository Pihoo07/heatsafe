import { useState } from 'react'

import AuditContext from './AuditContext'

import {
  createInitialAuditState,
} from '../constants/auditDefaults'

function AuditProvider({ children }) {
  const [auditState, setAuditState] = useState(
    createInitialAuditState
  )

  // Update one or more audit fields
  function updateAudit(updates) {
    setAuditState((previousState) => ({
      ...previousState,
      ...updates,
    }))
  }

  // Select a new original room image
  function setImageFile(file) {
    setAuditState({
      ...createInitialAuditState(),
      imageFile: file,
    })
  }

  // Store successful upload information
  function setUploadData(uploadData) {
    updateAudit({
      uploadId: uploadData.upload_id,
      objectKey: uploadData.object_key,
    })
  }

  // Update questionnaire information
  function updateQuestionnaire(updates) {
    setAuditState((previousState) => ({
      ...previousState,

      questionnaire: {
        ...previousState.questionnaire,
        ...updates,
      },

      // Previous findings no longer represent
      // the edited questionnaire.
      auditId: null,
      initialAudit: null,
      currentAudit: null,
      verificationAnswers: [],
      verificationResult: null,
      correctiveActions: [],
      reassessmentImageFile: null,
      reassessmentObjectKey: null,
      reassessmentQuestionnaire: null,
      reassessmentResult: null,
      reassessedAudit: null,
      error: null,
    }))
  }

  // Store initial audit response
  function setAuditResult(result) {
    updateAudit({
      auditId: result.audit_id,

      // Keep the original assessment separate
      // from subsequent verification updates.
      initialAudit: structuredClone(result),
      currentAudit: structuredClone(result),

      verificationAnswers: [],
      verificationResult: null,
      correctiveActions: [],
      reassessmentImageFile: null,
      reassessmentObjectKey: null,
      reassessmentQuestionnaire: null,
      reassessmentResult: null,
      reassessedAudit: null,
      error: null,
    })
  }

  // Store unsubmitted clarification answer drafts
  function setVerificationAnswers(answers) {
    updateAudit({
      verificationAnswers: answers,
    })
  }

  // Store verification response and merge findings
  function setVerificationResult(result) {
    setAuditState((previousState) => {
      const currentAudit = previousState.currentAudit

      if (
        !currentAudit ||
        result?.audit_id !== currentAudit.audit_id ||
        !Array.isArray(result.updated_hazards) ||
        !Array.isArray(result.remaining_questions)
      ) {
        return previousState
      }

      const updatedHazards = new Map(
        result.updated_hazards.map((hazard) => [
          hazard.hazard_id,
          hazard,
        ])
      )

      const mergedHazards = currentAudit.hazards.map(
        (hazard) =>
          updatedHazards.get(hazard.hazard_id) ||
          hazard
      )

      return {
        ...previousState,

        // Store the latest verification outcome.
        verificationResult: structuredClone(result),

        // Submitted answers must not be reused
        // automatically in another clarification round.
        verificationAnswers: [],

        currentAudit: {
          ...currentAudit,

          audit_status: result.audit_status,
          overall_risk: result.overall_risk,
          summary: structuredClone(result.summary),

          updated_at:
            result.verified_at ||
            currentAudit.updated_at,

          // Replace updated hazards by ID.
          // Preserve every unchanged finding.
          hazards: structuredClone(mergedHazards),

          // The backend determines which questions
          // remain pending after verification.
          clarification_questions: structuredClone(
            result.remaining_questions
          ),

          limitations: [
            ...new Set([
              ...(currentAudit.limitations || []),
              ...(result.limitations || []),
            ]),
          ],
        },

        // Previous comparisons may no longer reflect
        // the latest verification state.
        reassessmentResult: null,
        reassessedAudit: null,
        error: null,
      }
    })
  }

  // Store user-reported corrective actions
  function setCorrectiveActions(actions) {
    updateAudit({
      correctiveActions: actions,
      reassessmentResult: null,
      reassessedAudit: null,
    })
  }

  // Select an updated room image
  function setReassessmentImageFile(file) {
    updateAudit({
      reassessmentImageFile: file,
      reassessmentObjectKey: null,
      reassessmentResult: null,
      reassessedAudit: null,
    })
  }

  // Store reassessment upload information
  function setReassessmentObjectKey(objectKey) {
    updateAudit({
      reassessmentObjectKey: objectKey,
      reassessmentResult: null,
      reassessedAudit: null,
    })
  }

  // Store updated questionnaire
  function setReassessmentQuestionnaire(questionnaire) {
    updateAudit({
      reassessmentQuestionnaire: questionnaire,
      reassessmentResult: null,
      reassessedAudit: null,
    })
  }

  // Store reassessment comparison response
  function setReassessmentResult(result) {
    setAuditState((previousState) => {
      if (
        !previousState.currentAudit ||
        result?.original_audit_id !==
          previousState.currentAudit.audit_id ||
        result?.comparison?.before?.object_key !==
          previousState.currentAudit.object_key ||
        result?.comparison?.after?.object_key !==
          previousState.reassessmentObjectKey
      ) {
        return previousState
      }

      return {
        ...previousState,
        reassessmentResult: structuredClone(result),
        reassessedAudit: null,
        error: null,
      }
    })
  }

  // Store the complete new audit report
  function setReassessedAudit(result) {
    setAuditState((previousState) => {
      if (result === null) {
        return {
          ...previousState,
          reassessedAudit: null,
        }
      }

      const comparison =
        previousState.reassessmentResult

      if (
        !comparison ||
        result?.audit_id !== comparison.new_audit_id ||
        result?.object_key !==
          comparison.comparison?.after?.object_key
      ) {
        return previousState
      }

      return {
        ...previousState,
        reassessedAudit: structuredClone(result),
      }
    })
  }

  // Loading state
  function setLoading(isLoading) {
    updateAudit({ isLoading })
  }

  // Error state
  function setError(error) {
    updateAudit({ error })
  }

  // Clear existing errors
  function clearError() {
    updateAudit({ error: null })
  }

  // Reset the complete audit session
  function resetAudit() {
    setAuditState(createInitialAuditState())
  }

  const value = {
    auditState,
    updateAudit,
    setImageFile,
    setUploadData,
    updateQuestionnaire,
    setAuditResult,
    setVerificationAnswers,
    setVerificationResult,
    setCorrectiveActions,
    setReassessmentImageFile,
    setReassessmentObjectKey,
    setReassessmentQuestionnaire,
    setReassessmentResult,
    setReassessedAudit,
    setLoading,
    setError,
    clearError,
    resetAudit,
  }

  return (
    <AuditContext.Provider value={value}>
      {children}
    </AuditContext.Provider>
  )
}

export default AuditProvider
