
export const ROOM_TYPES = [
  { value: 'bedroom', label: 'Bedroom' },
  { value: 'living_room', label: 'Living Room' },
  { value: 'kitchen', label: 'Kitchen' },
  { value: 'bathroom', label: 'Bathroom' },
  { value: 'study_room', label: 'Study Room' },
  { value: 'other', label: 'Other' },
]

export const ROOM_SIZES = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
  { value: 'unknown', label: 'Not sure' },
]

export const HEATING_DEVICE_TYPES = [
  { value: 'electric_room_heater', label: 'Electric Room Heater' },
  { value: 'fan_heater', label: 'Fan Heater' },
  { value: 'radiant_heater', label: 'Radiant Heater' },
  { value: 'oil_filled_radiator', label: 'Oil-filled Radiator' },
  { value: 'electric_blanket', label: 'Electric Blanket' },
  { value: 'gas_heater', label: 'Gas Heater' },
  { value: 'kerosene_heater', label: 'Kerosene Heater' },
  { value: 'charcoal_brazier', label: 'Charcoal Brazier' },
  { value: 'wood_stove', label: 'Wood Stove' },
  { value: 'other', label: 'Other' },
  { value: 'unknown', label: 'Not sure' },
]

export const CONNECTION_TYPES = [
  { value: 'wall_socket', label: 'Wall Socket' },
  { value: 'extension_board', label: 'Extension Board' },
  { value: 'power_strip', label: 'Power Strip' },
  { value: 'not_applicable', label: 'Not Applicable' },
  { value: 'unknown', label: 'Not sure' },
]

export const NON_ELECTRIC_DEVICE_TYPES = [
  'gas_heater',
  'kerosene_heater',
  'charcoal_brazier',
  'wood_stove',
]

export const BOOLEAN_OPTIONS = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'unknown', label: 'Not sure' },
]

export const VENTILATION_QUESTIONS = [
  {
    key: 'windows_present',
    label: 'Does the room have windows?',
  },
  {
    key: 'windows_open',
    label: 'Are windows open during heating?',
  },
  {
    key: 'exhaust_fan_present',
    label: 'Is an exhaust fan available?',
  },
  {
    key: 'room_closed_during_heating',
    label: 'Is the room kept closed during heating?',
  },
  {
    key: 'carbon_monoxide_alarm_present',
    label: 'Is a carbon monoxide alarm installed?',
  },
]

function createId(prefix) {
  return `${prefix}_${crypto.randomUUID()}`
}

export function createHeatingDevice() {
  return {
    device_id: createId('device'),
    device_type: 'unknown',
    device_name: '',
    power_watts: null,
    quantity: 1,
    connection_type: 'unknown',
    connection_id: null,
    used_while_sleeping: null,
  }
}

export function createElectricalConnection() {
  return {
    connection_id: createId('connection'),
    connection_type: 'unknown',
    rated_current_amps: null,
    other_connected_devices: [],
  }
}

export function createConnectedDevice() {
  return {
    device_name: '',
    power_watts: null,
    quantity: 1,
  }
}
