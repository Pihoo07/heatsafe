
import { Zap, Info } from 'lucide-react'

import { SeverityBadge } from './AuditRiskSummary.jsx'
import { formatLabel } from '../../utils/formatters.js'

function formatNumber(value, unit = '') {
  if (!Number.isFinite(value)) {
    return 'Unknown'
  }

  return `${value.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  })}${unit ? ` ${unit}` : ''}`
}

function Metric({ label, value }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{label}</p>

      <p className="mt-1 break-words text-lg font-bold text-slate-900">
        {value}
      </p>
    </div>
  )
}

function Notes({ title, items }) {
  if (!Array.isArray(items) || !items.length) {
    return null
  }

  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <h4 className="text-xs font-semibold text-slate-700">
        {title}
      </h4>

      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-600">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

export default function ElectricalAnalysis({
  analysis,
}) {
  const connections = analysis?.connections || []

  return (
    <section className="
      min-w-0 space-y-5 rounded-2xl
      border border-slate-200 bg-white
      p-5 shadow-sm sm:p-6
    ">
      <header className="flex items-start gap-3">
        <div className="
          rounded-xl bg-orange-100
          p-3 text-orange-600
        ">
          <Zap className="h-5 w-5" />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Electrical load analysis
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Backend calculations based on reported
            electrical specifications.
          </p>
        </div>
      </header>

      {!analysis ? (
        <p className="text-sm text-slate-500">
          Electrical analysis is unavailable.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Metric
              label="Supply voltage"
              value={formatNumber(
                analysis.supply_voltage,
                'V'
              )}
            />

            <Metric
              label="Total known power"
              value={formatNumber(
                analysis.total_known_power_watts,
                'W'
              )}
            />
          </div>

          <p className="text-xs text-slate-500">
            Analysis status: {formatLabel(analysis.status)}
          </p>

          {connections.length === 0 && (
            <p className="text-sm text-slate-500">
              No connection-level calculations were returned.
            </p>
          )}

          {connections.map((connection, index) => {
            const utilization =
              connection.utilization_percent

            const hasUtilization =
              Number.isFinite(utilization) &&
              utilization >= 0

            const scale = hasUtilization
              ? Math.max(100, utilization)
              : 100

            const overloaded =
              connection.load_status === 'overloaded'

            return (
              <article
                key={connection.connection_id || index}
                className="
                  space-y-4 rounded-xl border
                  border-slate-200 p-4
                "
              >
                <header className="
                  flex flex-wrap items-center
                  justify-between gap-2
                ">
                  <h3 className="text-sm font-semibold text-slate-800">
                    {formatLabel(connection.connection_type)}
                  </h3>

                  <SeverityBadge
                    severity={connection.severity}
                  />
                </header>

                <div className="grid grid-cols-2 gap-2">
                  <Metric
                    label="Connected power"
                    value={formatNumber(
                      connection.connected_power_watts,
                      'W'
                    )}
                  />

                  <Metric
                    label="Rated capacity"
                    value={formatNumber(
                      connection.rated_power_watts,
                      'W'
                    )}
                  />

                  <Metric
                    label="Estimated current"
                    value={formatNumber(
                      connection.estimated_current_amps,
                      'A'
                    )}
                  />

                  <Metric
                    label="Rated current"
                    value={formatNumber(
                      connection.rated_current_amps,
                      'A'
                    )}
                  />
                </div>

                {hasUtilization && (
                  <div>
                    <div className="
                      mb-2 flex items-center
                      justify-between gap-2
                      text-xs font-semibold
                    ">
                      <span className="text-slate-600">
                        Rated capacity utilization
                      </span>

                      <span className={
                        overloaded
                          ? 'text-red-600'
                          : 'text-slate-700'
                      }>
                        {formatNumber(utilization, '%')}
                      </span>
                    </div>

                    <div
                      role="img"
                      aria-label={
                        `Load utilization ${utilization} percent; rated limit 100 percent`
                      }
                      className="
                        relative h-3 rounded-full
                        bg-slate-100
                      "
                    >
                      <div
                        className={`
                          h-full rounded-full
                          ${overloaded
                            ? 'bg-red-500'
                            : 'bg-orange-500'}
                        `}
                        style={{
                          width: `${utilization / scale * 100}%`,
                        }}
                      />

                      <div
                        className="
                          absolute -top-1 h-5
                          w-0.5 bg-slate-900
                        "
                        style={{
                          left: `calc(${100 / scale * 100}% - 1px)`,
                        }}
                      />
                    </div>

                    <p className="mt-2 text-xs text-slate-500">
                      Dark marker: reported rated limit
                    </p>
                  </div>
                )}

                <p className={`
                  text-sm font-semibold
                  ${overloaded
                    ? 'text-red-600'
                    : 'text-slate-700'}
                `}>
                  Load status: {formatLabel(connection.load_status)}
                </p>

                {connection.calculation_complete !== true && (
                  <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                    Calculation incomplete. Unknown values
                    must not be interpreted as zero load.
                  </p>
                )}

                {!!connection.connected_devices?.length && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="text-slate-500">
                        <tr>
                          <th className="py-2 pr-2">Device</th>
                          <th className="py-2 pr-2">Qty</th>
                          <th className="py-2">Power</th>
                        </tr>
                      </thead>

                      <tbody>
                        {connection.connected_devices.map(
                          (device, deviceIndex) => (
                            <tr
                              key={deviceIndex}
                              className="border-t border-slate-100"
                            >
                              <td className="py-2 pr-2 text-slate-700">
                                {device.device_name}
                              </td>

                              <td className="py-2 pr-2">
                                {device.quantity ?? '—'}
                              </td>

                              <td className="py-2">
                                {formatNumber(
                                  device.total_power_watts,
                                  'W'
                                )}
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                <Notes
                  title="Recommended actions"
                  items={connection.recommendations}
                />
              </article>
            )
          })}

          <Notes
            title="Missing information"
            items={analysis.missing_information}
          />

          <Notes
            title="Calculation assumptions"
            items={analysis.assumptions}
          />

          <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
            <Info className="h-4 w-4 shrink-0" />

            <p>
              Electrical estimates depend on reported
              specifications and do not certify the
              suitability of an electrical installation.
            </p>
          </div>
        </>
      )}
    </section>
  )
}
