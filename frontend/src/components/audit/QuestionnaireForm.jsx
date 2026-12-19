
import {
  House,
  Flame,
  Plug,
  Wind,
  Plus,
  Trash2,
  Info,
} from 'lucide-react'

import {
  FormSection,
  SelectField,
  TextField,
  NumberField,
  BooleanField,
} from './QuestionnaireFields.jsx'

import {
  ROOM_TYPES,
  ROOM_SIZES,
  HEATING_DEVICE_TYPES,
  CONNECTION_TYPES,
  NON_ELECTRIC_DEVICE_TYPES,
  VENTILATION_QUESTIONS,
  createHeatingDevice,
  createElectricalConnection,
  createConnectedDevice,
} from '../../constants/questionnaireOptions.js'

const addButtonStyles = `
  inline-flex w-full items-center
  justify-center gap-2 rounded-xl
  border border-dashed border-orange-300
  bg-orange-50/40 px-4 py-3
  text-sm font-semibold text-orange-700
  transition-colors hover:bg-orange-50
  focus-visible:outline-none
  focus-visible:ring-4
  focus-visible:ring-orange-100
`

function AddButton({ children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={addButtonStyles}
    >
      <Plus
        className="h-4 w-4"
        aria-hidden="true"
      />
      {children}
    </button>
  )
}

function RemoveButton({ onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="
        inline-flex shrink-0 items-center
        gap-2 rounded-lg px-3 py-2
        text-xs font-medium text-red-600
        transition-colors hover:bg-red-50
        focus-visible:outline-none
        focus-visible:ring-4
        focus-visible:ring-red-100
      "
    >
      <Trash2
        className="h-4 w-4"
        aria-hidden="true"
      />
      Remove
    </button>
  )
}

export default function QuestionnaireForm({
  value,
  onChange,
  errors = {},
  disabled = false,
}) {
  const {
    room,
    heating_devices: devices,
    electrical,
    ventilation,
  } = value

  const connections = electrical.connections

  const electricalConnectionTypes =
    CONNECTION_TYPES.filter(
      (option) =>
        option.value !== 'not_applicable'
    )

  // Room updates
  const updateRoom = (patch) => {
    onChange({
      ...value,
      room: {
        ...room,
        ...patch,
      },
    })
  }

  // Heating device updates
  const updateDevice = (deviceId, patch) => {
    onChange({
      ...value,
      heating_devices: devices.map((device) =>
        device.device_id === deviceId
          ? { ...device, ...patch }
          : device
      ),
    })
  }

  const addHeatingDevice = () => {
    onChange({
      ...value,
      heating_devices: [
        ...devices,
        createHeatingDevice(),
      ],
    })
  }

  const removeHeatingDevice = (deviceId) => {
    onChange({
      ...value,
      heating_devices: devices.filter(
        (device) => device.device_id !== deviceId
      ),
    })
  }

  const changeDeviceType = (device, type) => {
    const label = HEATING_DEVICE_TYPES.find(
      (option) => option.value === type
    )?.label

    const isNonElectric =
      NON_ELECTRIC_DEVICE_TYPES.includes(type)

    const wasNonElectric =
      device.connection_type === 'not_applicable'

    updateDevice(device.device_id, {
      device_type: type,
      device_name:
        device.device_name ||
        (type === 'unknown' ? '' : label || ''),
      power_watts: null,
      ...(isNonElectric
        ? {
            connection_type: 'not_applicable',
            connection_id: null,
          }
        : wasNonElectric
          ? {
              connection_type: 'unknown',
              connection_id: null,
            }
          : {}),
    })
  }

  // Electrical updates
  const updateElectrical = (patch) => {
    onChange({
      ...value,
      electrical: {
        ...electrical,
        ...patch,
      },
    })
  }

  const addConnection = () => {
    updateElectrical({
      connections: [
        ...connections,
        createElectricalConnection(),
      ],
    })
  }

  const updateConnection = (
    connectionId,
    patch
  ) => {
    const nextConnections = connections.map(
      (connection) =>
        connection.connection_id === connectionId
          ? { ...connection, ...patch }
          : connection
    )

    // Keep linked heaters synchronized.
    const nextDevices = devices.map((device) =>
      device.connection_id === connectionId &&
      patch.connection_type !== undefined
        ? {
            ...device,
            connection_type: patch.connection_type,
          }
        : device
    )

    onChange({
      ...value,
      heating_devices: nextDevices,
      electrical: {
        ...electrical,
        connections: nextConnections,
      },
    })
  }

  const removeConnection = (connectionId) => {
    onChange({
      ...value,
      heating_devices: devices.map((device) =>
        device.connection_id === connectionId
          ? {
              ...device,
              connection_id: null,
              connection_type: 'unknown',
            }
          : device
      ),
      electrical: {
        ...electrical,
        connections: connections.filter(
          (connection) =>
            connection.connection_id !== connectionId
        ),
      },
    })
  }

  const assignConnection = (
    device,
    connectionId
  ) => {
    if (connectionId === '__new__') {
      const connection =
        createElectricalConnection()

      onChange({
        ...value,
        heating_devices: devices.map((item) =>
          item.device_id === device.device_id
            ? {
                ...item,
                connection_id:
                  connection.connection_id,
                connection_type:
                  connection.connection_type,
              }
            : item
        ),
        electrical: {
          ...electrical,
          connections: [
            ...connections,
            connection,
          ],
        },
      })

      return
    }

    const connection = connections.find(
      (item) =>
        item.connection_id === connectionId
    )

    if (!connection) return

    updateDevice(device.device_id, {
      connection_id: connection.connection_id,
      connection_type: connection.connection_type,
    })
  }

  const addConnectedDevice = (connection) => {
    updateConnection(connection.connection_id, {
      other_connected_devices: [
        ...connection.other_connected_devices,
        createConnectedDevice(),
      ],
    })
  }

  const updateConnectedDevice = (
    connection,
    index,
    patch
  ) => {
    updateConnection(connection.connection_id, {
      other_connected_devices:
        connection.other_connected_devices.map(
          (device, deviceIndex) =>
            deviceIndex === index
              ? { ...device, ...patch }
              : device
        ),
    })
  }

  const removeConnectedDevice = (
    connection,
    index
  ) => {
    updateConnection(connection.connection_id, {
      other_connected_devices:
        connection.other_connected_devices.filter(
          (_, deviceIndex) =>
            deviceIndex !== index
        ),
    })
  }

  // Ventilation updates
  const updateVentilation = (key, answer) => {
    const nextVentilation = {
      ...ventilation,
      [key]: answer,
    }

    if (
      key === 'windows_present' &&
      answer === false
    ) {
      nextVentilation.windows_open = false
    }

    onChange({
      ...value,
      ventilation: nextVentilation,
    })
  }

  const connectionOptions = [
    ...connections.map((connection, index) => {
      const typeLabel = CONNECTION_TYPES.find(
        (option) =>
          option.value === connection.connection_type
      )?.label

      return {
        value: connection.connection_id,
        label:
          `Connection ${index + 1} — ${typeLabel || 'Not sure'}`,
      }
    }),
    {
      value: '__new__',
      label: '+ Add a new connection',
    },
  ]

  return (
    <fieldset
      disabled={disabled}
      className="
        min-w-0 space-y-6
        disabled:opacity-70
      "
    >
      {/* Information notice */}
      <div className="
        flex items-start gap-3
        rounded-xl border border-orange-200
        bg-orange-50 p-4
      ">
        <Info
          className="
            mt-0.5 h-5 w-5 shrink-0
            text-orange-600
          "
          aria-hidden="true"
        />

        <div>
          <p className="text-sm font-semibold text-orange-900">
            Provide accurate information
          </p>

          <p className="
            mt-1 text-sm leading-relaxed
            text-orange-800
          ">
            Leave unknown numeric values blank.
            Select Not sure when you are uncertain.
            Never guess electrical specifications
            or inspect energized equipment.
          </p>
        </div>
      </div>

      {/* Section 1: Room details */}
      <FormSection
        icon={House}
        title="Room details"
        description="Tell us about the room you want to assess."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            label="Room type"
            required
            value={room.room_type}
            options={ROOM_TYPES}
            onChange={(room_type) =>
              updateRoom({ room_type })
            }
            error={errors['room.room_type']}
          />

          <SelectField
            label="Room size"
            value={room.room_size}
            options={ROOM_SIZES}
            onChange={(room_size) =>
              updateRoom({ room_size })
            }
            error={errors['room.room_size']}
            hint="Choose an approximate size."
          />
        </div>
      </FormSection>

      {/* Section 2: Heating devices */}
      <FormSection
        icon={Flame}
        title="Heating devices"
        description="Add the heating devices used in this room."
      >
        <div className="space-y-4">
          {devices.length === 0 && (
            <div className="
              rounded-xl border border-dashed
              border-slate-300 bg-slate-50
              p-6 text-center
            ">
              <Flame
                className="
                  mx-auto mb-3 h-8 w-8
                  text-slate-400
                "
                aria-hidden="true"
              />

              <p className="text-sm font-medium text-slate-700">
                No heating devices added
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Add at least one device to continue.
              </p>
            </div>
          )}

          {devices.map((device, index) => {
            const path = `heating_devices.${index}`

            const isNonElectric =
              NON_ELECTRIC_DEVICE_TYPES.includes(
                device.device_type
              )

            return (
              <article
                key={device.device_id}
                className="
                  min-w-0 rounded-xl border
                  border-slate-200 bg-slate-50
                  p-4 sm:p-5
                "
              >
                <header className="
                  mb-5 flex items-center
                  justify-between gap-3
                ">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Heating device {index + 1}
                  </h3>

                  <RemoveButton
                    label={`Remove heating device ${index + 1}`}
                    onClick={() =>
                      removeHeatingDevice(
                        device.device_id
                      )
                    }
                  />
                </header>

                <div className="grid gap-5 sm:grid-cols-2">
                  <SelectField
                    label="Device type"
                    value={device.device_type}
                    options={HEATING_DEVICE_TYPES}
                    onChange={(type) =>
                      changeDeviceType(device, type)
                    }
                    error={
                      errors[`${path}.device_type`]
                    }
                  />

                  <TextField
                    label="Device name"
                    required
                    value={device.device_name}
                    placeholder="e.g. Bedroom heater"
                    onChange={(device_name) =>
                      updateDevice(device.device_id, {
                        device_name,
                      })
                    }
                    error={
                      errors[`${path}.device_name`]
                    }
                  />

                  <NumberField
                    label="Electrical power rating (W)"
                    value={device.power_watts}
                    disabled={isNonElectric}
                    placeholder="Enter wattage if known"
                    onChange={(power_watts) =>
                      updateDevice(device.device_id, {
                        power_watts,
                      })
                    }
                    hint={
                      isNonElectric
                        ? 'Not applicable to this fuel-burning device.'
                        : 'Leave blank if unknown.'
                    }
                    error={
                      errors[`${path}.power_watts`]
                    }
                  />

                  <NumberField
                    label="Quantity"
                    required
                    min={1}
                    step={1}
                    value={device.quantity}
                    onChange={(quantity) =>
                      updateDevice(device.device_id, {
                        quantity,
                      })
                    }
                    hint="Group identical devices on the same connection only."
                    error={
                      errors[`${path}.quantity`]
                    }
                  />

                  {!isNonElectric ? (
                    <div className="sm:col-span-2">
                      <SelectField
                        label="Electrical connection"
                        required
                        value={device.connection_id}
                        options={connectionOptions}
                        onChange={(connectionId) =>
                          assignConnection(
                            device,
                            connectionId
                          )
                        }
                        hint="Select the same connection for devices sharing a socket or extension board."
                        error={
                          errors[`${path}.connection_id`] ||
                          errors[`${path}.connection_type`]
                        }
                      />
                    </div>
                  ) : (
                    <div className="
                      rounded-lg bg-white p-3
                      text-xs text-slate-600
                      sm:col-span-2
                    ">
                      Electrical connection is not
                      applicable to this heating device.
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <BooleanField
                      label="Is this device used while sleeping?"
                      value={device.used_while_sleeping}
                      onChange={(used_while_sleeping) =>
                        updateDevice(device.device_id, {
                          used_while_sleeping,
                        })
                      }
                      error={
                        errors[`${path}.used_while_sleeping`]
                      }
                    />
                  </div>
                </div>
              </article>
            )
          })}

          {errors.heating_devices && (
            <p role="alert" className="text-sm text-red-600">
              {errors.heating_devices}
            </p>
          )}

          <AddButton onClick={addHeatingDevice}>
            Add Heating Device
          </AddButton>
        </div>
      </FormSection>

      {/* Section 3: Electrical connections */}
      <FormSection
        icon={Plug}
        title="Electrical connections"
        description="Describe the connections and appliances sharing the electrical load."
      >
        <div className="space-y-5">
          <NumberField
            label="Supply voltage (V)"
            value={electrical.supply_voltage}
            placeholder="Enter voltage if known"
            onChange={(supply_voltage) =>
              updateElectrical({ supply_voltage })
            }
            hint="Leave blank if you do not know the supply voltage."
            error={
              errors['electrical.supply_voltage']
            }
          />

          {connections.length === 0 && (
            <p className="
              rounded-xl bg-slate-50 p-4
              text-sm text-slate-500
            ">
              No electrical connections added.
              Add a connection if your heating
              devices use electricity.
            </p>
          )}

          {connections.map((connection, index) => {
            const path =
              `electrical.connections.${index}`

            const linkedDevices = devices.filter(
              (device) =>
                device.connection_id ===
                connection.connection_id
            )

            return (
              <article
                key={connection.connection_id}
                className="
                  min-w-0 rounded-xl border
                  border-slate-200 bg-slate-50
                  p-4 sm:p-5
                "
              >
                <header className="
                  mb-5 flex items-center
                  justify-between gap-3
                ">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Connection {index + 1}
                  </h3>

                  <RemoveButton
                    label={`Remove connection ${index + 1}`}
                    onClick={() =>
                      removeConnection(
                        connection.connection_id
                      )
                    }
                  />
                </header>

                <div className="grid gap-5 sm:grid-cols-2">
                  <SelectField
                    label="Connection type"
                    value={connection.connection_type}
                    options={electricalConnectionTypes}
                    onChange={(connection_type) =>
                      updateConnection(
                        connection.connection_id,
                        { connection_type }
                      )
                    }
                    error={
                      errors[`${path}.connection_type`]
                    }
                  />

                  <NumberField
                    label="Rated current (A)"
                    value={connection.rated_current_amps}
                    placeholder="Enter rating if known"
                    onChange={(rated_current_amps) =>
                      updateConnection(
                        connection.connection_id,
                        { rated_current_amps }
                      )
                    }
                    hint="Use a known manufacturer rating only."
                    error={
                      errors[`${path}.rated_current_amps`]
                    }
                  />
                </div>

                {/* Linked heaters */}
                <div className="
                  mt-5 rounded-lg border
                  border-slate-200 bg-white p-3
                ">
                  <p className="text-xs font-semibold text-slate-700">
                    Heating devices using this connection
                  </p>

                  {linkedDevices.length > 0 ? (
                    <ul className="mt-2 space-y-1">
                      {linkedDevices.map((device) => (
                        <li
                          key={device.device_id}
                          className="
                            break-words text-xs
                            text-slate-600
                          "
                        >
                          {device.device_name ||
                            'Unnamed heating device'}
                          {' × '}
                          {device.quantity ?? '?'}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">
                      No heating devices linked.
                    </p>
                  )}
                </div>

                {/* Additional appliances */}
                <div className="
                  mt-5 space-y-4 border-t
                  border-slate-200 pt-5
                ">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-800">
                      Other connected appliances
                    </h4>

                    <p className="mt-1 text-xs text-slate-500">
                      Include appliances sharing this
                      connection. Do not add heaters
                      already listed above.
                    </p>
                  </div>

                  {connection.other_connected_devices.map(
                    (device, deviceIndex) => {
                      const devicePath =
                        `${path}.other_connected_devices.${deviceIndex}`

                      return (
                        <div
                          key={deviceIndex}
                          className="
                            rounded-xl border
                            border-slate-200
                            bg-white p-4
                          "
                        >
                          <div className="
                            mb-4 flex items-center
                            justify-between gap-2
                          ">
                            <p className="text-xs font-semibold text-slate-700">
                              Appliance {deviceIndex + 1}
                            </p>

                            <RemoveButton
                              label={`Remove appliance ${deviceIndex + 1}`}
                              onClick={() =>
                                removeConnectedDevice(
                                  connection,
                                  deviceIndex
                                )
                              }
                            />
                          </div>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <TextField
                                label="Appliance name"
                                required
                                value={device.device_name}
                                placeholder="e.g. Electric kettle"
                                onChange={(device_name) =>
                                  updateConnectedDevice(
                                    connection,
                                    deviceIndex,
                                    { device_name }
                                  )
                                }
                                error={
                                  errors[`${devicePath}.device_name`]
                                }
                              />
                            </div>

                            <NumberField
                              label="Power rating (W)"
                              value={device.power_watts}
                              placeholder="If known"
                              onChange={(power_watts) =>
                                updateConnectedDevice(
                                  connection,
                                  deviceIndex,
                                  { power_watts }
                                )
                              }
                              error={
                                errors[`${devicePath}.power_watts`]
                              }
                            />

                            <NumberField
                              label="Quantity"
                              required
                              min={1}
                              step={1}
                              value={device.quantity}
                              onChange={(quantity) =>
                                updateConnectedDevice(
                                  connection,
                                  deviceIndex,
                                  { quantity }
                                )
                              }
                              error={
                                errors[`${devicePath}.quantity`]
                              }
                            />
                          </div>
                        </div>
                      )
                    }
                  )}

                  <AddButton
                    onClick={() =>
                      addConnectedDevice(connection)
                    }
                  >
                    Add Connected Appliance
                  </AddButton>
                </div>
              </article>
            )
          })}

          <AddButton onClick={addConnection}>
            Add Electrical Connection
          </AddButton>
        </div>
      </FormSection>

      {/* Section 4: Ventilation */}
      <FormSection
        icon={Wind}
        title="Ventilation and air safety"
        description="Describe the ventilation conditions while heating the room."
      >
        <div className="space-y-5">
          {VENTILATION_QUESTIONS.map(
            ({ key, label }, index) => (
              <div
                key={key}
                className={
                  index > 0
                    ? 'border-t border-slate-200 pt-5'
                    : ''
                }
              >
                <BooleanField
                  label={label}
                  value={ventilation[key]}
                  disabled={
                    key === 'windows_open' &&
                    ventilation.windows_present === false
                  }
                  onChange={(answer) =>
                    updateVentilation(key, answer)
                  }
                  error={
                    errors[`ventilation.${key}`]
                  }
                />
              </div>
            )
          )}

          <div className="
            flex items-start gap-2
            rounded-xl bg-slate-50 p-4
          ">
            <Info
              className="
                mt-0.5 h-4 w-4 shrink-0
                text-slate-500
              "
              aria-hidden="true"
            />

            <p className="
              text-xs leading-relaxed
              text-slate-600
            ">
              HeatSafe cannot measure carbon
              monoxide levels from a photograph.
              Unknown ventilation information
              must not be interpreted as evidence
              that the room is safe.
            </p>
          </div>
        </div>
      </FormSection>
    </fieldset>
  )
}
