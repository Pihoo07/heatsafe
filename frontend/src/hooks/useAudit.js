
import { useContext } from 'react'

import AuditContext from '../context/AuditContext'

function useAudit() {
  const context = useContext(AuditContext)

  if (context === null) {
    throw new Error(
      'useAudit must be used within an AuditProvider'
    )
  }

  return context
}

export default useAudit
