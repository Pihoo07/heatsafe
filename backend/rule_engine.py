"""Deterministic safety rule engine for HeatSafe."""

import json
import math
from pathlib import Path
from datetime import datetime, timezone
from uuid import uuid4


DATA_DIR = Path(__file__).resolve().parent.parent / "data"

SEVERITY_ORDER = {
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 4,
}


def load_json(filename):
    """Load a JSON database from the project data directory."""

    file_path = DATA_DIR / filename

    with file_path.open("r", encoding="utf-8") as file:
        return json.load(file)


def load_safety_rules():
    """Load safety rules indexed by rule ID."""

    database = load_json("safety_rules.json")

    return {
        rule["rule_id"]: rule
        for rule in database["rules"]
    }


def load_device_profiles():
    """Load device profiles indexed by device type."""

    database = load_json("device_profiles.json")

    return {
        profile["device_type"]: profile
        for profile in database["profiles"]
    }


SAFETY_RULES = load_safety_rules()
DEVICE_PROFILES = load_device_profiles()


def get_rule(rule_id):
    """Retrieve a safety rule by its ID."""

    return SAFETY_RULES.get(rule_id)


def get_device_profile(device_type):
    """Retrieve a device profile with an unknown-device fallback."""

    return DEVICE_PROFILES.get(
        device_type,
        DEVICE_PROFILES["unknown"],
    )

def create_hazard(
    rule_id,
    evidence=None,
    confidence="high",
    marker=None,
    description=None,
):
    """Create a standardized hazard from a safety rule."""

    rule = get_rule(rule_id)

    if rule is None:
        raise ValueError(f"Unknown safety rule: {rule_id}")

    verification_required = rule["verification_required"]

    finding_status = (
        "unverified"
        if verification_required or rule["source"] == "visual_ai"
        else "supported"
    )

    return {
        "hazard_id": f"hazard_{uuid4().hex}",
        "category": rule["category"],
        "title": rule["title"],
        "description": description or rule["description"],
        "severity": rule["severity"],
        "confidence": confidence,
        "source": rule["source"],
        "evidence": list(evidence or []),
        "potential_consequences": list(
            rule["potential_consequences"]
        ),
        "recommendations": list(rule["recommendations"]),
        "marker": marker,
        "verification_required": verification_required,
        "finding_status": finding_status,
        "rule_ids": [rule_id],
    }

def detect_electrical_hazards(electrical_analysis):
    """Generate hazards from electrical calculation results."""

    hazards = []

    rule_mapping = {
        "overloaded": "ELEC_001",
        "near_limit": "ELEC_003",
    }

    for connection in electrical_analysis.get("connections", []):
        load_status = connection.get("load_status")
        rule_id = rule_mapping.get(load_status)

        if rule_id is None:
            continue

        evidence = [
            f"Connection: {connection.get('connection_id')}",
            f"Connection type: {connection.get('connection_type')}",
            f"Known connected load: {connection.get('connected_power_watts')} W",
            f"Rated capacity: {connection.get('rated_power_watts')} W",
            f"Estimated current: {connection.get('estimated_current_amps')} A",
            f"Capacity utilization: {connection.get('utilization_percent')}%",
        ]

        if not connection.get("calculation_complete"):
            evidence.append(
                "Additional device specifications are missing. "
                "Actual electrical load may be higher."
            )

        hazard = create_hazard(
            rule_id,
            evidence=evidence,
            confidence="high",
        )

        hazards.append(hazard)

        connection.setdefault("related_hazard_ids", []).append(
            hazard["hazard_id"]
        )

    return hazards

def detect_device_usage_hazards(heating_devices):
    """Detect unsafe heating device usage from user input."""

    hazards = []

    for device in heating_devices:
        device_type = device.get("device_type", "unknown")
        profile = get_device_profile(device_type)

        device_name = (
            device.get("device_name")
            or profile["display_name"]
        )

        applicable_rules = profile["applicable_rule_ids"]

        evidence = [
            f"Device: {device_name}",
            f"Device type: {device_type}",
        ]

        # Portable electric heater connected through an extension.
        if (
            "ELEC_002" in applicable_rules
            and profile["portable_space_heater"] is True
            and device.get("connection_type") in {
                "extension_board", "power_strip"
            }
        ):
            hazard = create_hazard(
                "ELEC_002",
                evidence=evidence + [
                    f"Connection type: {device.get('connection_type')}"
                ],
                confidence="high",
            )

            hazards.append(hazard)

        # Portable space heater operated while sleeping.
        if (
            "DEV_001" in applicable_rules
            and profile["portable_space_heater"] is True
            and device.get("used_while_sleeping") is True
        ):
            hazard = create_hazard(
                "DEV_001",
                evidence=evidence + [
                    "User reports operating the heater while sleeping."
                ],
                confidence="high",
            )

            hazards.append(hazard)

    return hazards

def detect_ventilation_hazards(heating_devices, ventilation):
    """Detect potential ventilation and combustion-related hazards."""

    hazards = []
    ventilation = ventilation or {}

    for device in heating_devices:
        device_type = device.get("device_type", "unknown")
        profile = get_device_profile(device_type)

        if profile["combustion"] is not True:
            continue

        device_name = (
            device.get("device_name")
            or profile["display_name"]
        )

        applicable_rules = profile["applicable_rule_ids"]

        evidence = [
            f"Device: {device_name}",
            f"Energy source: {profile['energy_source']}",
        ]

        # Indoor charcoal combustion risk.
        if "CO_001" in applicable_rules:
            hazards.append(
                create_hazard(
                    "CO_001",
                    evidence=evidence + [
                        "Charcoal brazier reported as an indoor heating device."
                    ],
                    confidence="high",
                )
            )

        # Potentially inadequate ventilation.
        if (
            "VENT_001" in applicable_rules
            and ventilation.get("room_closed_during_heating") is True
        ):
            hazards.append(
                create_hazard(
                    "VENT_001",
                    evidence=evidence + [
                        "User reports keeping the room closed during heating."
                    ],
                    confidence="medium",
                )
            )

        # Missing carbon monoxide alarm.
        if (
            "CO_002" in applicable_rules
            and ventilation.get("carbon_monoxide_alarm_present") is False
        ):
            hazards.append(
                create_hazard(
                    "CO_002",
                    evidence=evidence + [
                        "User reports no carbon monoxide alarm."
                    ],
                    confidence="high",
                )
            )

    return hazards

def validate_marker(marker):
    """Validate normalized visual hazard coordinates."""

    if not isinstance(marker, dict):
        return None

    if marker.get("type") != "bounding_box":
        return None

    coordinates = {}

    for key in ("x", "y", "width", "height"):
        value = marker.get(key)

        if (
            not isinstance(value, (int, float))
            or isinstance(value, bool)
            or not 0 <= value <= 1
            or not math.isfinite(value)
        ):
            return None

        coordinates[key] = float(value)

    x = coordinates["x"]
    y = coordinates["y"]
    width = coordinates["width"]
    height = coordinates["height"]

    if width <= 0 or height <= 0:
        return None

    if x + width > 1 or y + height > 1:
        return None

    return {
        "type": "bounding_box",
        **coordinates,
    }

def process_visual_observations(observations):
    """Convert AI visual observations into standardized hazards."""

    hazards = []

    if not isinstance(observations, list):
        return hazards

    visual_rules = {
        rule["trigger"]: rule_id
        for rule_id, rule in SAFETY_RULES.items()
        if rule["source"] == "visual_ai"
    }

    for observation in observations:
        if not isinstance(observation, dict):
            continue

        trigger = observation.get("trigger")

        if not isinstance(trigger, str):
            continue

        rule_id = visual_rules.get(trigger)

        if rule_id is None:
            continue

        confidence = observation.get("confidence", "low")

        if confidence not in ("high", "medium", "low"):
            confidence = "low"

        evidence = observation.get("evidence", [])

        if not isinstance(evidence, list):
            continue

        evidence = [
            item.strip()[:500]
            for item in evidence
            if isinstance(item, str) and item.strip()
        ][:5]

        if not evidence:
            continue

        marker = validate_marker(
            observation.get("marker")
        )

        hazard = create_hazard(
            rule_id,
            evidence=evidence,
            confidence=confidence,
            marker=marker,
        )

        hazards.append(hazard)

    return hazards

def calculate_overall_risk(hazards, assessment_complete=False):
    """Determine overall risk from active hazards."""

    active_hazards = [
        hazard for hazard in hazards
        if hazard.get("finding_status") != "resolved"
    ]

    severities = [
        hazard["severity"]
        for hazard in active_hazards
        if hazard.get("severity") in SEVERITY_ORDER
    ]

    if severities:
        return max(
            severities,
            key=lambda severity: SEVERITY_ORDER[severity],
        )

    if active_hazards or not assessment_complete:
        return "undetermined"

    return "no_hazards_detected"


def generate_hazard_summary(hazards):
    """Generate counts of active hazards by severity."""

    summary = {
        "total_hazards": 0,
        "critical": 0,
        "high": 0,
        "medium": 0,
        "low": 0,
        "pending_verification": 0,
    }

    for hazard in hazards:
        if hazard.get("finding_status") == "resolved":
            continue

        summary["total_hazards"] += 1

        severity = hazard.get("severity")

        if severity in SEVERITY_ORDER:
            summary[severity] += 1

        if hazard.get("verification_required") is True:
            summary["pending_verification"] += 1

    return summary

CLARIFICATION_TEMPLATES = {
    "FIRE_001": (
        "Is the combustible material closer to the heater "
        "than the required minimum clearance?"
    ),
    "FIRE_002": (
        "Is the heater positioned on an unstable or "
        "unsuitable surface?"
    ),
    "VENT_001": (
        "Does the room lack the ventilation or venting "
        "required by the heater manufacturer?"
    ),
    "BURN_001": (
        "Can occupants accidentally touch the heater's "
        "hot surfaces during normal use?"
    ),
    "GEN_001": (
        "Does the cable cross an area where people walk?"
    ),
}


def generate_clarification_questions(hazards):
    """Generate verification questions for uncertain hazards."""

    questions = []

    for hazard in hazards:
        if hazard.get("finding_status") == "resolved":
            continue

        if hazard.get("verification_required") is not True:
            continue

        question_text = None

        for rule_id in hazard.get("rule_ids", []):
            question_text = CLARIFICATION_TEMPLATES.get(
                rule_id
            )

            if question_text:
                break

        if not question_text:
            question_text = (
                "Based on your current observations, "
                "can you confirm that this potential "
                f"hazard is still present: {hazard['title']}?"
            )

        questions.append({
            "question_id": f"question_{uuid4().hex}",
            "hazard_id": hazard["hazard_id"],
            "question": question_text,
            "answer_type": "single_choice",
            "options": [
                {"value": "yes", "label": "Yes"},
                {"value": "no", "label": "No"},
                {"value": "unknown", "label": "Not sure"},
            ],
            "required": True,
        })

    return questions

def run_safety_assessment(
    heating_devices,
    ventilation,
    electrical_analysis,
    visual_observations=None,
    assessment_complete=False,
):
    """Combine deterministic and visual safety findings."""

    hazards = []

    hazards.extend(
        detect_electrical_hazards(electrical_analysis)
    )

    hazards.extend(
        detect_device_usage_hazards(heating_devices)
    )

    hazards.extend(
        detect_ventilation_hazards(
            heating_devices,
            ventilation,
        )
    )

    hazards.extend(
        process_visual_observations(
            visual_observations
        )
    )

    hazards.sort(
        key=lambda hazard: SEVERITY_ORDER.get(
            hazard["severity"], 0
        ),
        reverse=True,
    )

    questions = generate_clarification_questions(hazards)

    return {
        "audit_status": (
            "awaiting_verification"
            if questions else "completed"
        ),
        "overall_risk": calculate_overall_risk(
            hazards,
            assessment_complete,
        ),
        "summary": generate_hazard_summary(hazards),
        "hazards": hazards,
        "clarification_questions": questions,
        "electrical_analysis": electrical_analysis,
    }

def apply_verification_answer(hazard, question, answer):
    """Update a hazard using a user's verification answer."""

    if question["hazard_id"] != hazard["hazard_id"]:
        raise ValueError("Question does not belong to this hazard.")

    valid_answers = {
        option["value"]
        for option in question["options"]
    }

    if not isinstance(answer, str) or answer not in valid_answers:
        raise ValueError("Invalid verification answer.")

    updated = {
        **hazard,
        "evidence": list(hazard.get("evidence", [])),
    }

    if answer == "yes":
        updated["finding_status"] = "user_confirmed"
        updated["confidence"] = "high"
        updated["verification_required"] = False
        updated["source"] = "combined"

        updated["evidence"].append(
            f"User answered Yes: {question['question']}"
        )

    elif answer == "no":
        updated["finding_status"] = "user_disputed"
        updated["verification_required"] = False
        updated["source"] = "combined"

        updated["evidence"].append(
            f"User answered No: {question['question']}"
        )

    elif answer == "unknown":
        updated["finding_status"] = "unverified"
        updated["verification_required"] = True

        updated["evidence"].append(
            f"User answered Not sure: {question['question']}"
        )

    return updated

def process_verification_answers(audit, answers):
    """Process clarification answers for an existing audit."""

    if not isinstance(answers, list) or not answers:
        raise ValueError("At least one answer is required.")

    hazards = {
        hazard["hazard_id"]: hazard
        for hazard in audit["hazards"]
    }

    questions = {
        question["question_id"]: question
        for question in audit["clarification_questions"]
    }

    updated_hazards = {}
    answered_questions = set()
    completed_questions = set()

    verification_summary = {
        "questions_answered": 0,
        "hazards_confirmed": 0,
        "hazards_disputed": 0,
        "hazards_remaining_uncertain": 0,
    }

    for item in answers:
        if not isinstance(item, dict):
            raise ValueError("Invalid answer format.")

        question_id = item.get("question_id")
        answer = item.get("answer")

        if not isinstance(question_id, str):
            raise ValueError("Invalid question ID.")

        if question_id not in questions:
            raise ValueError("Unknown question ID.")

        if question_id in answered_questions:
            raise ValueError("Duplicate question answer.")

        question = questions[question_id]
        hazard_id = question["hazard_id"]

        if hazard_id not in hazards:
            raise ValueError("Associated hazard not found.")

        hazard = updated_hazards.get(
            hazard_id, hazards[hazard_id]
        )

        updated = apply_verification_answer(
            hazard, question, answer
        )

        updated_hazards[hazard_id] = updated
        answered_questions.add(question_id)

        if answer != "unknown":
            completed_questions.add(question_id)

    all_hazards = [
        updated_hazards.get(h["hazard_id"], h)
        for h in audit["hazards"]
    ]

    remaining_questions = [
        question
        for question in audit["clarification_questions"]
        if question["question_id"] not in completed_questions
    ]

    verification_summary["questions_answered"] = len(
        answered_questions
    )

    verification_summary["hazards_confirmed"] = sum(
        h["finding_status"] == "user_confirmed"
        for h in updated_hazards.values()
    )

    verification_summary["hazards_disputed"] = sum(
        h["finding_status"] == "user_disputed"
        for h in updated_hazards.values()
    )

    verification_summary["hazards_remaining_uncertain"] = sum(
        h.get("verification_required") is True
        for h in all_hazards
        if h.get("finding_status") != "resolved"
    )

    return {
        "status": "success",
        "audit_id": audit["audit_id"],
        "audit_status": (
            "awaiting_verification"
            if any(q["required"] for q in remaining_questions)
            else "completed"
        ),
        "verified_at": datetime.now(timezone.utc).isoformat(),
        "overall_risk": calculate_overall_risk(
            all_hazards,
            audit.get("assessment_complete", False),
        ),
        "verification_summary": verification_summary,
        "summary": generate_hazard_summary(all_hazards),
        "updated_hazards": list(updated_hazards.values()),
        "remaining_questions": remaining_questions,
        "limitations": audit.get("limitations", []),
    }