"""Electrical load calculation engine for HeatSafe."""

import math


# Precautionary load threshold, not a universal safety standard.
NEAR_LIMIT_THRESHOLD = 80.0
OVERLOAD_THRESHOLD = 100.0


ELECTRIC_DEVICE_TYPES = {
    "electric_room_heater",
    "fan_heater",
    "radiant_heater",
    "oil_filled_radiator",
    "electric_blanket",
}


def is_positive_number(value):
    """Check whether a value is a valid positive number."""
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
        and value > 0
    )


def calculate_total_power(power_watts, quantity=1):
    """Calculate the combined power of identical devices."""
    if not is_positive_number(power_watts):
        return None

    if type(quantity) is not int or quantity < 1:
        return None

    return power_watts * quantity


def calculate_current(power_watts, voltage):
    """Estimate current in amperes using I = P / V."""
    if not is_positive_number(power_watts):
        return None

    if not is_positive_number(voltage):
        return None

    return power_watts / voltage


def calculate_rated_power(voltage, rated_current_amps):
    """Calculate estimated rated power using P = V * I."""
    if not is_positive_number(voltage):
        return None

    if not is_positive_number(rated_current_amps):
        return None

    return voltage * rated_current_amps


def calculate_utilization(connected_power, rated_power):
    """Calculate the percentage of rated capacity being used."""
    if not is_positive_number(connected_power):
        return None

    if not is_positive_number(rated_power):
        return None

    return (connected_power / rated_power) * 100
    
def classify_load(utilization_percent, calculation_complete=True):
    """Classify electrical load using known capacity utilization."""

    if utilization_percent is None:
        return "unknown"

    if utilization_percent == 0:
        return "within_rating" if calculation_complete else "unknown"

    if not is_positive_number(utilization_percent):
        return "unknown"

    # Known load alone can establish an overload.
    if utilization_percent > OVERLOAD_THRESHOLD:
        return "overloaded"

    # Missing specifications prevent a reliable classification.
    if not calculation_complete:
        return "unknown"

    if utilization_percent >= NEAR_LIMIT_THRESHOLD:
        return "near_limit"

    return "within_rating"


def get_load_severity(load_status):
    """Map electrical load status to a risk severity."""

    severity_map = {
        "overloaded": "critical",
        "near_limit": "medium",
        "within_rating": "low",
        "unknown": None,
        "not_applicable": None,
    }

    return severity_map.get(load_status)


def get_load_recommendations(load_status):
    """Generate recommendations for the electrical load status."""

    recommendations = {
        "overloaded": [
            "Stop using the overloaded connection.",
            "Reduce the connected electrical load.",
            "Follow the heater manufacturer's connection requirements.",
            "Consult a qualified electrician if the connection rating is uncertain.",
        ],
        "near_limit": [
            "Avoid connecting additional high-power devices.",
            "Check the connection and device manufacturer ratings.",
        ],
        "within_rating": [
            "Do not exceed the manufacturer's rated capacity.",
            "Check for damaged plugs, loose sockets and overheating.",
        ],
        "unknown": [
            "Check the power ratings of all connected devices.",
            "Confirm the socket or extension board current rating.",
            "Do not assume the connection is safe until verified.",
        ],
        "not_applicable": [],
    }

    return recommendations.get(load_status, recommendations["unknown"])

def calculate_connected_devices(devices):
    """Calculate known device loads and identify missing specifications."""

    connected_devices = []
    missing_information = []
    total_known_power = 0

    for index, device in enumerate(devices):
        device_name = device.get("device_name") or f"Device {index + 1}"
        power_watts = device.get("power_watts")
        quantity = device.get("quantity")

        total_power = calculate_total_power(power_watts, quantity)

        if total_power is None:
            missing_information.append(
                f"Valid power rating or quantity required for {device_name}."
            )
        else:
            total_known_power += total_power

        connected_devices.append({
            "device_name": device_name,
            "power_watts": power_watts,
            "quantity": quantity,
            "total_power_watts": total_power,
        })

    return {
        "connected_devices": connected_devices,
        "total_known_power_watts": total_known_power,
        "calculation_complete": not missing_information,
        "missing_information": missing_information,
    }

def analyze_connection(connection, devices, supply_voltage):
    """Analyze the electrical load of an individual connection."""

    device_analysis = calculate_connected_devices(devices)

    connected_power = device_analysis["total_known_power_watts"]
    missing_information = device_analysis["missing_information"].copy()

    rated_current = connection.get("rated_current_amps")

    if not is_positive_number(supply_voltage):
        missing_information.append("Valid supply voltage required.")

    if not is_positive_number(rated_current):
        missing_information.append("Valid connection current rating required.")

    rated_power = calculate_rated_power(
        supply_voltage, rated_current
    )

    estimated_current = calculate_current(
        connected_power, supply_voltage
    )

    utilization = calculate_utilization(
        connected_power, rated_power
    )

    calculation_complete = not missing_information

    # Handle zero known load without treating missing data as safe.
    if connected_power == 0 and calculation_complete:
        estimated_current = 0.0
        utilization = 0.0

    load_status = classify_load(
        utilization, calculation_complete
    )

    return {
        "connection_id": connection.get("connection_id"),
        "connection_type": connection.get("connection_type", "unknown"),
        "rated_current_amps": rated_current,
        "rated_power_watts": rated_power,
        "connected_power_watts": connected_power,
        "estimated_current_amps": (
            round(estimated_current, 2)
            if estimated_current is not None else None
        ),
        "utilization_percent": (
            round(utilization, 2)
            if utilization is not None else None
        ),
        "load_status": load_status,
        "severity": get_load_severity(load_status),
        "calculation_complete": calculation_complete,
        "connected_devices": device_analysis["connected_devices"],
        "related_hazard_ids": [],
        "recommendations": get_load_recommendations(load_status),
        "missing_information": missing_information,
    }

def analyze_electrical(heating_devices, electrical):
    """Generate the complete electrical load analysis."""

    electrical = electrical or {}
    supply_voltage = electrical.get("supply_voltage")
    connections = electrical.get("connections") or []

    results = []
    missing_information = []
    total_known_power = 0

    electric_devices = [
        device for device in heating_devices
        if device.get("device_type") in ELECTRIC_DEVICE_TYPES
        or device.get("connection_type") in {
            "wall_socket", "extension_board", "power_strip"
        }
    ]

    processed_connections = set()

    for connection in connections:
        connection_id = connection.get("connection_id")

        devices = [
            device for device in electric_devices
            if device.get("connection_id") == connection_id
            and connection_id is not None
        ]

        devices.extend(
            connection.get("other_connected_devices") or []
        )

        result = analyze_connection(
            connection, devices, supply_voltage
        )

        results.append(result)
        total_known_power += result["connected_power_watts"]

        missing_information.extend(
            result["missing_information"]
        )

        if connection_id is not None:
            processed_connections.add(connection_id)

    for device in electric_devices:
        if device.get("connection_id") not in processed_connections:
            name = device.get("device_name") or "Heating device"

            missing_information.append(
                f"Electrical connection details required for {name}."
            )

            power = calculate_total_power(
                device.get("power_watts"),
                device.get("quantity")
            )

            if power is not None:
                total_known_power += power

    uncertain_devices = [
        device for device in heating_devices
        if device not in electric_devices
        and device.get("device_type") in {"unknown", "other", None}
    ]

    if uncertain_devices:
        missing_information.append(
            "Confirm whether unidentified heating devices use electricity."
        )

    if not electric_devices and not connections and not missing_information:
        status = "not_applicable"
    elif not results:
        status = "unavailable"
    elif missing_information:
        status = "partial"
    else:
        status = "completed"

    return {
        "status": status,
        "supply_voltage": supply_voltage,
        "total_known_power_watts": total_known_power,
        "connections": results,
        "missing_information": missing_information,
        "assumptions": [
            "Calculations use user-provided device specifications.",
            "Connected devices are assumed to operate simultaneously.",
            "Current is estimated using power divided by voltage.",
            "The 80 percent threshold is a precautionary warning.",
            "Calculated load does not certify electrical safety.",
        ],
    }