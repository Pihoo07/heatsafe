import pytest

from backend.electrical import (
    calculate_total_power,
    calculate_current,
    calculate_rated_power,
    calculate_utilization,
    classify_load,
    analyze_connection,
    analyze_electrical,
)


def test_total_power():
    assert calculate_total_power(2000, 2) == 4000


def test_current():
    assert calculate_current(3500, 230) == pytest.approx(15.21739)


def test_rated_power():
    assert calculate_rated_power(230, 6) == 1380


def test_utilization():
    assert calculate_utilization(3500, 1380) == pytest.approx(253.62319)


@pytest.mark.parametrize(
    "utilization,complete,expected",
    [
        (50, True, "within_rating"),
        (80, True, "near_limit"),
        (100, True, "near_limit"),
        (120, True, "overloaded"),
        (None, True, "unknown"),
        (50, False, "unknown"),
        (120, False, "overloaded"),
        (0, True, "within_rating"),
    ],
)
def test_load_classification(utilization, complete, expected):
    assert classify_load(utilization, complete) == expected


def test_invalid_inputs():
    assert calculate_total_power(None, 1) is None
    assert calculate_total_power(2000, 0) is None
    assert calculate_total_power(-100, 1) is None
    assert calculate_current(2000, 0) is None
    assert calculate_rated_power(230, None) is None


def test_missing_device_power():
    result = analyze_connection(
        {"rated_current_amps": 6},
        [{"device_name": "Heater", "power_watts": None, "quantity": 1}],
        230,
    )

    assert result["load_status"] == "unknown"
    assert result["calculation_complete"] is False


def test_complete_electrical_analysis():
    heating_devices = [
        {
            "device_id": "device_001",
            "device_type": "electric_room_heater",
            "device_name": "Heater",
            "power_watts": 2000,
            "quantity": 1,
            "connection_type": "extension_board",
            "connection_id": "connection_001",
        }
    ]

    electrical = {
        "supply_voltage": 230,
        "connections": [
            {
                "connection_id": "connection_001",
                "connection_type": "extension_board",
                "rated_current_amps": 6,
                "other_connected_devices": [
                    {
                        "device_name": "Kettle",
                        "power_watts": 1500,
                        "quantity": 1,
                    }
                ],
            }
        ],
    }

    result = analyze_electrical(heating_devices, electrical)
    connection = result["connections"][0]

    assert result["status"] == "completed"
    assert result["total_known_power_watts"] == 3500
    assert connection["rated_power_watts"] == 1380
    assert connection["estimated_current_amps"] == 15.22
    assert connection["utilization_percent"] == 253.62
    assert connection["load_status"] == "overloaded"
    assert connection["severity"] == "critical"

def test_overload_with_missing_information():
    result = analyze_connection(
        {"rated_current_amps": 6},
        [
            {"power_watts": 2000, "quantity": 1},
            {"power_watts": None, "quantity": 1},
        ],
        230,
    )

    assert result["load_status"] == "overloaded"
    assert result["calculation_complete"] is False


def test_missing_voltage():
    result = analyze_connection(
        {"rated_current_amps": 6},
        [{"power_watts": 2000, "quantity": 1}],
        None,
    )

    assert result["load_status"] == "unknown"
    assert result["estimated_current_amps"] is None


def test_missing_connection_rating():
    result = analyze_connection(
        {"rated_current_amps": None},
        [{"power_watts": 2000, "quantity": 1}],
        230,
    )

    assert result["load_status"] == "unknown"
    assert result["calculation_complete"] is False


def test_non_electric_heater():
    result = analyze_electrical(
        [{"device_type": "gas_heater"}],
        {},
    )

    assert result["status"] == "not_applicable"


def test_unassigned_electric_heater():
    result = analyze_electrical(
        [
            {
                "device_type": "electric_room_heater",
                "power_watts": 2000,
                "quantity": 1,
            }
        ],
        {"supply_voltage": 230, "connections": []},
    )

    assert result["status"] == "unavailable"
    assert result["total_known_power_watts"] == 2000
    assert result["missing_information"]