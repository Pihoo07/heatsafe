
import {
  ROOM_TYPES,
  ROOM_SIZES,
  HEATING_DEVICE_TYPES,
  CONNECTION_TYPES,
  NON_ELECTRIC_DEVICE_TYPES,
  VENTILATION_QUESTIONS,
} from '../constants/questionnaireOptions.js'

function isSupported(value, options) {
  return options.some(
    (option) => option.value === value
  )
}

function isPositiveNumberOrNull(value) {
  return (
    value === null ||
    (
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value > 0
    )
  )
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0
}

function isBooleanOrNull(value) {
  return value === null || typeof value === 'boolean'
}

function isNonEmptyString(value) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0
  )
}

export function validateQuestionnaire(questionnaire) {
  const errors = {}

  const room = questionnaire?.room
  const devices = questionnaire?.heating_devices
  const electrical = questionnaire?.electrical
  const ventilation = questionnaire?.ventilation

  // Room information
  if (!isSupported(room?.room_type, ROOM_TYPES)) {
    errors['room.room_type'] =
      'Please select a room type.'
  }

  if (!isSupported(room?.room_size, ROOM_SIZES)) {
    errors['room.room_size'] =
      'Please select a room size.'
  }

  // Electrical information
  if (
    !isPositiveNumberOrNull(
      electrical?.supply_voltage
    )
  ) {
    errors['electrical.supply_voltage'] =
      'Enter a positive voltage or leave it unknown.'
  }

  const connections = Array.isArray(
    electrical?.connections
  )
    ? electrical.connections
    : []

  if (!Array.isArray(electrical?.connections)) {
    errors['electrical.connections'] =
      'Electrical connection information is invalid.'
  }

  const connectionIds = new Set()

  connections.forEach((connection, index) => {
    const path = `electrical.connections.${index}`

    if (
      !isNonEmptyString(connection.connection_id) ||
      connectionIds.has(connection.connection_id)
    ) {
      errors[`${path}.connection_id`] =
        'Electrical connection ID is invalid.'
    }

    connectionIds.add(connection.connection_id)

    if (
      !isSupported(
        connection.connection_type,
        CONNECTION_TYPES
      ) ||
      connection.connection_type === 'not_applicable'
    ) {
      errors[`${path}.connection_type`] =
        'Select a valid electrical connection type.'
    }

    if (
      !isPositiveNumberOrNull(
        connection.rated_current_amps
      )
    ) {
      errors[`${path}.rated_current_amps`] =
        'Enter a positive current rating or leave it unknown.'
    }

    if (
      !Array.isArray(
        connection.other_connected_devices
      )
    ) {
      errors[`${path}.other_connected_devices`] =
        'Connected appliance information is invalid.'

      return
    }

    connection.other_connected_devices.forEach(
      (device, deviceIndex) => {
        const devicePath =
          `${path}.other_connected_devices.${deviceIndex}`

        if (!isNonEmptyString(device.device_name)) {
          errors[`${devicePath}.device_name`] =
            'Enter an appliance name.'
        }

        if (
          !isPositiveNumberOrNull(device.power_watts)
        ) {
          errors[`${devicePath}.power_watts`] =
            'Enter positive wattage or leave it unknown.'
        }

        if (!isPositiveInteger(device.quantity)) {
          errors[`${devicePath}.quantity`] =
            'Quantity must be a positive whole number.'
        }
      }
    )
  })

  // Heating devices
  if (!Array.isArray(devices) || devices.length === 0) {
    errors.heating_devices =
      'Add at least one heating device.'
  } else {
    const deviceIds = new Set()

    devices.forEach((device, index) => {
      const path = `heating_devices.${index}`

      if (
        !isNonEmptyString(device.device_id) ||
        deviceIds.has(device.device_id)
      ) {
        errors[`${path}.device_id`] =
          'Heating device ID is invalid.'
      }

      deviceIds.add(device.device_id)

      if (
        !isSupported(
          device.device_type,
          HEATING_DEVICE_TYPES
        )
      ) {
        errors[`${path}.device_type`] =
          'Select a valid heating device type.'
      }

      if (!isNonEmptyString(device.device_name)) {
        errors[`${path}.device_name`] =
          'Enter a heating device name.'
      }

      if (
        !isPositiveNumberOrNull(device.power_watts)
      ) {
        errors[`${path}.power_watts`] =
          'Enter positive wattage or leave it unknown.'
      }

      if (!isPositiveInteger(device.quantity)) {
        errors[`${path}.quantity`] =
          'Quantity must be a positive whole number.'
      }

      if (
        !isBooleanOrNull(device.used_while_sleeping)
      ) {
        errors[`${path}.used_while_sleeping`] =
          'Select Yes, No or Not sure.'
      }

      if (
        !isSupported(
          device.connection_type,
          CONNECTION_TYPES
        )
      ) {
        errors[`${path}.connection_type`] =
          'Select a valid connection type.'
      }

      if (device.connection_type === 'not_applicable') {
        if (
          !NON_ELECTRIC_DEVICE_TYPES.includes(
            device.device_type
          ) ||
          device.connection_id !== null
        ) {
          errors[`${path}.connection_id`] =
            'Check the heating device connection.'
        }
      } else {
        const connection = connections.find(
          (item) =>
            item.connection_id === device.connection_id
        )

        if (!connection) {
          errors[`${path}.connection_id`] =
            'Select or add an electrical connection.'
        } else if (
          connection.connection_type !==
          device.connection_type
        ) {
          errors[`${path}.connection_type`] =
            'Connection type does not match the selected connection.'
        }
      }
    })
  }

  // Ventilation information
  VENTILATION_QUESTIONS.forEach(({ key }) => {
    if (!isBooleanOrNull(ventilation?.[key])) {
      errors[`ventilation.${key}`] =
        'Select Yes, No or Not sure.'
    }
  })

  if (
    ventilation?.windows_present === false &&
    ventilation?.windows_open === true
  ) {
    errors['ventilation.windows_open'] =
      'Windows cannot be open if none are present.'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export function createAuditPayload(
  objectKey,
  questionnaire
) {
  if (!isNonEmptyString(objectKey)) {
    throw new Error(
      'A successfully uploaded image is required.'
    )
  }

  const validation =
    validateQuestionnaire(questionnaire)

  if (!validation.valid) {
    const error = new Error(
      'Please correct the questionnaire errors.'
    )

    error.name = 'QuestionnaireValidationError'
    error.details = validation.errors

    throw error
  }

  return {
    object_key: objectKey,
    room: structuredClone(questionnaire.room),
    heating_devices: structuredClone(
      questionnaire.heating_devices
    ),
    electrical: structuredClone(
      questionnaire.electrical
    ),
    ventilation: structuredClone(
      questionnaire.ventilation
    ),
  }
}
