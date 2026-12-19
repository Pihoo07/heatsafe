
import {
  ShieldAlert,
  AlertTriangle,
  AlertCircle,
  Info,
  HelpCircle,
} from 'lucide-react'

const riskConfig = {
  critical: {
    label: 'Critical',
    icon: ShieldAlert,
    style: 'bg-red-50 text-red-700 border-red-200',
  },
  high: {
    label: 'High',
    icon: AlertTriangle,
    style: 'bg-orange-50 text-orange-800 border-orange-200',
  },
  medium: {
    label: 'Medium',
    icon: AlertCircle,
    style: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  low: {
    label: 'Low',
    icon: Info,
    style: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  unknown: {
    label: 'Unknown',
    icon: HelpCircle,
    style: 'bg-slate-100 text-slate-700 border-slate-200',
  },
}

function RiskBadge({ severity, className = '' }) {
  const key = String(severity ?? '').toLowerCase()
  const config = riskConfig[key] || riskConfig.unknown
  const Icon = config.icon

  return (
    <span
      className={`
        inline-flex items-center gap-1.5 rounded-full
        border px-3 py-1 text-xs font-semibold
        ${config.style} ${className}
      `}
    >
      <Icon size={14} aria-hidden="true" />
      {config.label}
    </span>
  )
}

export default RiskBadge
