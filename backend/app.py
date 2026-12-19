import json
import logging
import os
import math

from datetime import datetime, timezone
from uuid import uuid4

from backend.electrical import analyze_electrical

from backend.rule_engine import (
    run_safety_assessment,
    process_verification_answers,
)

from backend.reassessment import (
    run_reassessment,
    evaluate_resolution_evidence,
    prepare_updated_assessment,
    build_reassessment_response,
)

from backend.bedrock_service import (
    analyze_room_image,
    BedrockAnalysisError,
    InvalidImageError,
)

from backend.storage import (
    StorageError,
    AuditNotFoundError,
    AuditConflictError,
    generate_presigned_upload_url,
    retrieve_uploaded_image,
    save_audit,
    get_audit,
    update_audit,
    save_reassessment_atomic,
    generate_presigned_view_url,
)

from backend.auth import (
    AuthenticationError,
    AuthorizationError,
    get_authenticated_user,
    validate_resource_owner,
)

from backend.storage import validate_upload_owner

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)

API_VERSION = "1.0.0"
SERVICE_NAME = "heatsafe"

ALLOWED_ORIGIN = os.getenv(
    "ALLOWED_ORIGIN",
    "http://localhost:5173",
)

class APIError(Exception):
    """Represent a controlled API error."""

    def __init__(self, status_code, code, message, details=None):
        super().__init__(message)

        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details


def json_response(status_code, data):
    """Build an API Gateway-compatible JSON response."""

    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Access-Control-Allow-Headers": (
                "Content-Type,Authorization"
            ),
            "Access-Control-Allow-Methods": (
                "GET,POST,OPTIONS"
            ),
            "Cache-Control": "no-store",
        },
        "body": json.dumps(data, allow_nan=False),
    }


def error_response(
    status_code,
    code,
    message,
    details=None,
    request_id=None,
    retryable=None,
):
    """Generate a standardized API error response."""

    response = {
        "status": "error",
        "error_code": code,
        "message": message,
        "details": details if details is not None else [],
        "retryable": (
            status_code in {429, 502, 503, 504}
            if retryable is None
            else retryable
        ),
    }

    if request_id is not None:
        response["request_id"] = request_id

    return json_response(status_code, response)

def reject_invalid_constant(value):
    raise ValueError("Invalid JSON numeric constant.")


def parse_request_body(event):
    """Parse and validate incoming JSON request bodies."""

    if event.get("isBase64Encoded"):
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Base64 request bodies are not supported.",
        )

    body = event.get("body")

    if not isinstance(body, str) or not body.strip():
        raise APIError(
            400,
            "INVALID_REQUEST",
            "A JSON request body is required.",
        )

    if len(body) > 262144 or len(body.encode("utf-8")) > 262144:
        raise APIError(
            413,
            "FILE_TOO_LARGE",
            "Request body exceeds the allowed size.",
        )

    try:
        data = json.loads(
            body,
            parse_constant=reject_invalid_constant,
        )

    except (ValueError, RecursionError) as exc:
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Invalid JSON request body.",
        ) from exc

    if not isinstance(data, dict):
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Request body must be a JSON object.",
        )

    return data


def require_fields(data, fields):
    """Check that required request fields are present."""

    missing = [
        field for field in fields
        if field not in data
    ]

    if missing:
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Required fields are missing.",
            details=missing,
        )

def handle_health():
    """Return the API health status."""

    return json_response(
        200,
        {
            "status": "ok",
            "service": SERVICE_NAME,
            "version": API_VERSION,
        },
    )

def handle_upload_url(event):
    user_id = get_authenticated_user(event)
    """Generate a presigned URL for a room image."""

    data = parse_request_body(event)

    require_fields(
        data,
        ["file_name", "content_type", "file_size"],
    )

    from backend.storage import validate_upload_request

    try:
        validate_upload_request(
            data["file_name"],
            data["content_type"],
            data["file_size"],
        )

    except StorageError as exc:
        raise APIError(
            400,
            "INVALID_FILE",
            str(exc),
        ) from exc

    result = generate_presigned_upload_url(
        file_name=data["file_name"],
        content_type=data["content_type"],
        file_size=data["file_size"],
        user_id=user_id,
    )

    return json_response(200, result)

VALID_ROOM_TYPES = {
    "bedroom",
    "living_room",
    "kitchen",
    "bathroom",
    "study_room",
    "other",
}

VALID_ROOM_SIZES = {
    "small",
    "medium",
    "large",
    "unknown",
}

VALID_DEVICE_TYPES = {
    "electric_room_heater",
    "fan_heater",
    "radiant_heater",
    "oil_filled_radiator",
    "electric_blanket",
    "gas_heater",
    "kerosene_heater",
    "charcoal_brazier",
    "wood_stove",
    "other",
    "unknown",
}

VALID_CONNECTION_TYPES = {
    "wall_socket",
    "extension_board",
    "power_strip",
    "not_applicable",
    "unknown",
}
def validate_audit_request(data):
    """Validate the initial audit request structure."""

    from backend.storage import validate_object_key

    require_fields(
        data,
        [
            "object_key",
            "room",
            "heating_devices",
            "electrical",
            "ventilation",
        ],
    )

    try:
        validate_object_key(data["object_key"])

    except StorageError as exc:
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Invalid image object key.",
        ) from exc

    for field in ["room", "electrical", "ventilation"]:
        if not isinstance(data[field], dict):
            raise APIError(
                400,
                "INVALID_REQUEST",
                f"{field} must be an object.",
            )

    room = data["room"]

    require_fields(room, ["room_type", "room_size"])

    if (
        not isinstance(room["room_type"], str)
        or room["room_type"] not in VALID_ROOM_TYPES
    ):
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Invalid room type.",
        )

    if (
        not isinstance(room["room_size"], str)
        or room["room_size"] not in VALID_ROOM_SIZES
    ):
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Invalid room size.",
        )

    devices = data["heating_devices"]

    if not isinstance(devices, list) or not devices:
        raise APIError(
            400,
            "INVALID_REQUEST",
            "At least one heating device is required.",
        )

    if not all(isinstance(device, dict) for device in devices):
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Invalid heating device data.",
        )

    validate_electrical_input(
        data["electrical"],
        devices,
    )

    validate_ventilation_input(
        data["ventilation"]
    )

    return data

def validate_positive_number(value, field, maximum):
    """Validate bounded, finite, positive numeric inputs."""

    if value is None:
        return

    if (
        type(value) not in (int, float)
        or not 0.001 <= value <= maximum
        or not math.isfinite(value)
    ):
        raise APIError(
            400,
            "INVALID_REQUEST",
            f"{field} must be a finite number "
            f"between 0.001 and {maximum}, or null.",
            details=[
                {
                    "field": field,
                    "message": (
                        "Value is outside the supported "
                        "numeric range."
                    ),
                }
            ],
        )


def validate_optional_boolean(value, field):
    """Allow true, false or null."""

    if value is not None and type(value) is not bool:
        raise APIError(
            400,
            "INVALID_REQUEST",
            f"Invalid {field}.",
        )


def validate_identifier(value, field):
    """Validate a nonempty identifier."""

    if (
        not isinstance(value, str)
        or not value.strip()
        or len(value) > 100
    ):
        raise APIError(
            400,
            "INVALID_REQUEST",
            f"Invalid {field}.",
        )

def validate_heating_devices(devices):
    """Validate heating device specifications."""

    if not isinstance(devices, list) or not 1 <= len(devices) <= 20:
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Provide between 1 and 20 heating devices.",
        )

    device_ids = set()

    for device in devices:
        if not isinstance(device, dict):
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Invalid heating device.",
            )

        require_fields(
            device,
            [
                "device_id",
                "device_type",
                "device_name",
                "power_watts",
                "quantity",
                "connection_type",
                "connection_id",
                "used_while_sleeping",
            ],
        )

        device_id = device["device_id"]

        validate_identifier(device_id, "device_id")

        if device_id in device_ids:
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Duplicate device ID.",
            )

        device_ids.add(device_id)

        device_type = device["device_type"]

        if (
            not isinstance(device_type, str)
            or device_type not in VALID_DEVICE_TYPES
        ):
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Invalid device type.",
            )

        name = device["device_name"]

        if (
            not isinstance(name, str)
            or not name.strip()
            or len(name) > 100
        ):
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Invalid device name.",
            )

        validate_positive_number(
            device["power_watts"],
            "power_watts",
            100000,
        )

        quantity = device["quantity"]

        if type(quantity) is not int or not 1 <= quantity <= 100:
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Invalid device quantity.",
            )

        connection_type = device["connection_type"]

        if (
            not isinstance(connection_type, str)
            or connection_type not in VALID_CONNECTION_TYPES
        ):
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Invalid connection type.",
            )

        electric_device_types = {
            "electric_room_heater",
            "fan_heater",
            "radiant_heater",
            "oil_filled_radiator",
            "electric_blanket",
        }

        combustion_device_types = {
            "gas_heater",
            "kerosene_heater",
            "charcoal_brazier",
            "wood_stove",
        }

        if (
            device_type in electric_device_types
            and connection_type == "not_applicable"
        ):
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Electric heating devices require "
                "an electrical connection type.",
            )

        if device_type in combustion_device_types:
            if connection_type != "not_applicable":
                raise APIError(
                    400,
                    "INVALID_REQUEST",
                    "Fuel-burning heating devices must "
                    "use a non-applicable electrical "
                    "connection type.",
                )

            if device["power_watts"] is not None:
                raise APIError(
                    400,
                    "INVALID_REQUEST",
                    "Electrical power must be null "
                    "for fuel-burning heating devices.",
                )

        connection_id = device["connection_id"]

        if connection_id is not None:
            validate_identifier(
                connection_id,
                "connection_id",
            )

        validate_optional_boolean(
            device["used_while_sleeping"],
            "used_while_sleeping",
        )

    return devices

def validate_electrical_input(electrical, heating_devices):
    """Validate electrical specifications and connections."""

    require_fields(
        electrical,
        ["supply_voltage", "connections"],
    )

    validate_positive_number(
        electrical["supply_voltage"],
        "supply_voltage",
        1000,
    )

    connections = electrical["connections"]

    if not isinstance(connections, list) or len(connections) > 20:
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Invalid electrical connections.",
        )

    connection_map = {}

    for connection in connections:
        if not isinstance(connection, dict):
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Invalid connection data.",
            )

        require_fields(
            connection,
            [
                "connection_id",
                "connection_type",
                "rated_current_amps",
                "other_connected_devices",
            ],
        )

        connection_id = connection["connection_id"]

        validate_identifier(
            connection_id,
            "connection_id",
        )

        if connection_id in connection_map:
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Duplicate connection ID.",
            )

        connection_type = connection["connection_type"]

        if connection_type not in (
            "wall_socket",
            "extension_board",
            "power_strip",
            "unknown",
        ):
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Invalid electrical connection type.",
            )

        connection_map[connection_id] = connection_type

        validate_positive_number(
            connection["rated_current_amps"],
            "rated_current_amps",
            1000,
        )

        other_devices = connection["other_connected_devices"]

        if (
            not isinstance(other_devices, list)
            or len(other_devices) > 20
        ):
            raise APIError(
                400,
                "INVALID_REQUEST",
                "Invalid connected devices.",
            )

        for device in other_devices:
            if not isinstance(device, dict):
                raise APIError(
                    400,
                    "INVALID_REQUEST",
                    "Invalid connected device.",
                )

            require_fields(
                device,
                ["device_name", "power_watts", "quantity"],
            )

            validate_identifier(
                device["device_name"],
                "device_name",
            )

            validate_positive_number(
                device["power_watts"],
                "power_watts",
                100000,
            )

            quantity = device["quantity"]

            if (
                type(quantity) is not int
                or not 1 <= quantity <= 100
            ):
                raise APIError(
                    400,
                    "INVALID_REQUEST",
                    "Invalid connected device quantity.",
                )

    for device in heating_devices:
        connection_id = device["connection_id"]
        connection_type = device["connection_type"]

        if connection_type == "not_applicable":
            if connection_id is not None:
                raise APIError(
                    400,
                    "INVALID_REQUEST",
                    "Unexpected connection ID.",
                )

        if connection_id is not None:
            if connection_id not in connection_map:
                raise APIError(
                    400,
                    "INVALID_REQUEST",
                    "Referenced connection does not exist.",
                )

            actual_type = connection_map[connection_id]

            if (
                connection_type != "unknown"
                and actual_type != "unknown"
                and connection_type != actual_type
            ):
                raise APIError(
                    400,
                    "INVALID_REQUEST",
                    "Connection type mismatch.",
                )

    return electrical

def validate_ventilation_input(ventilation):
    """Validate ventilation and CO alarm information."""

    fields = [
        "windows_present",
        "windows_open",
        "exhaust_fan_present",
        "room_closed_during_heating",
        "carbon_monoxide_alarm_present",
    ]

    require_fields(ventilation, fields)

    for field in fields:
        validate_optional_boolean(
            ventilation[field],
            field,
        )

    if (
        ventilation["windows_present"] is False
        and ventilation["windows_open"] is True
    ):
        raise APIError(
            400,
            "INVALID_REQUEST",
            "Windows cannot be open if none are present.",
        )

    return ventilation

BASE_LIMITATIONS = [
    "HeatSafe is an AI-assisted screening tool, "
    "not a certified safety inspection.",

    "Photographs cannot establish carbon monoxide levels, "
    "actual ventilation rates or hidden electrical faults.",

    "Visual hazard markers are approximate and do not "
    "represent exact physical measurements.",

    "Electrical calculations depend on user-provided "
    "device specifications and connection ratings.",

    "No hazards detected does not guarantee safety.",
]

def is_assessment_complete(data, electrical_analysis, visual_analysis):
    """Check whether essential assessment information is available."""

    if visual_analysis.get("image_quality") != "clear":
        return False

    if electrical_analysis.get("status") not in (
        "completed",
        "not_applicable",
    ):
        return False

    for connection in data["electrical"]["connections"]:
        if connection["connection_type"] == "unknown":
            return False

    combustion_types = {
        "gas_heater",
        "kerosene_heater",
        "charcoal_brazier",
        "wood_stove",
    }

    for device in data["heating_devices"]:
        device_type = device["device_type"]

        if device_type in ("unknown", "other"):
            return False

        if device_type not in combustion_types:
            if device["connection_type"] in (
                "unknown",
                "not_applicable",
            ):
                return False

            if device["connection_id"] is None:
                return False

            if device["power_watts"] is None:
                return False

        if device["used_while_sleeping"] is None:
            return False

        if device_type in combustion_types:
            ventilation = data["ventilation"]

            if any(
                value is None
                for value in ventilation.values()
            ):
                return False

    return True


def build_assessment_limitations(
    visual_analysis,
    assessment_complete,
):
    """Combine standard and assessment-specific limitations."""

    limitations = list(BASE_LIMITATIONS)

    limitations.extend(
        visual_analysis.get("limitations", [])
    )

    if not assessment_complete:
        limitations.append(
            "Some essential assessment information is "
            "missing or uncertain."
        )

    return list(dict.fromkeys(limitations))

def build_assessment(data):
    """Run the complete HeatSafe assessment pipeline."""

    uploaded_image = retrieve_uploaded_image(
        data["object_key"]
    )

    try:
        visual_analysis = analyze_room_image(
            uploaded_image["bytes"]
        )

    except InvalidImageError as exc:
        raise APIError(
            400,
            "INVALID_FILE",
            "The uploaded image is invalid or unsupported.",
        ) from exc

    except BedrockAnalysisError:
        logger.warning(
            "Visual analysis unavailable. "
            "Continuing with rule-based assessment."
        )

        visual_analysis = {
            "image_quality": "unusable",
            "observations": [],
            "limitations": [
                "AI visual analysis could not be completed. "
                "The assessment is based only on supplied "
                "device information, electrical calculations "
                "and applicable safety rules. "
                "Visual hazards have not been assessed."
            ],
        }

    electrical_analysis = analyze_electrical(
        data["heating_devices"],
        data["electrical"],
    )

    assessment_complete = is_assessment_complete(
        data,
        electrical_analysis,
        visual_analysis,
    )

    assessment = run_safety_assessment(
        heating_devices=data["heating_devices"],
        ventilation=data["ventilation"],
        electrical_analysis=electrical_analysis,
        visual_observations=visual_analysis["observations"],
        assessment_complete=assessment_complete,
    )

    assessment["assessment_complete"] = assessment_complete
    assessment["image_version_id"] = uploaded_image["version_id"]

    assessment["limitations"] = build_assessment_limitations(
        visual_analysis,
        assessment_complete,
    )

    return assessment

def handle_audit(event):
    """Process and store an initial safety audit."""
    user_id = get_authenticated_user(event)

    data = parse_request_body(event)

    validate_audit_request(data)

    validate_upload_owner(
        data["object_key"],
        user_id,
    )

    assessment = build_assessment(data)

    audit = {
        "status": "success",
        "audit_id": f"audit_{uuid4().hex}",
        "created_at": datetime.now(
            timezone.utc
        ).isoformat(),
        "object_key": data["object_key"],
        **assessment,
    }

    record = {
        **audit,
        "request_data": data,
    }
    record["owner_id"] = user_id
    response = build_public_audit_response(record)

    save_audit(record)

    return json_response(200, response)


def handle_verify(event):
    user_id = get_authenticated_user(event)
    """Process clarification answers and update an audit."""

    data = parse_request_body(event)

    require_fields(
        data,
        ["audit_id", "answers"],
    )

    validate_identifier(
        data["audit_id"],
        "audit_id",
    )

    audit = get_audit(data["audit_id"])
    validate_resource_owner(audit, user_id)
    try:
        result = process_verification_answers(
            audit,
            data["answers"],
        )

    except ValueError as exc:
        raise APIError(
            400,
            "INVALID_ANSWER",
            str(exc),
        ) from exc

    updated_hazards = {
        hazard["hazard_id"]: hazard
        for hazard in result["updated_hazards"]
    }

    updated_audit = dict(audit)

    updated_audit["hazards"] = [
        updated_hazards.get(
            hazard["hazard_id"],
            hazard,
        )
        for hazard in audit["hazards"]
    ]

    updated_audit["audit_status"] = result["audit_status"]
    updated_audit["overall_risk"] = result["overall_risk"]
    updated_audit["summary"] = result["summary"]
    updated_audit["verified_at"] = result["verified_at"]

    updated_audit["clarification_questions"] = (
        result["remaining_questions"]
    )

    updated_audit["verification_summary"] = (
        result["verification_summary"]
    )

    update_audit(
        updated_audit,
        expected_version=audit["version"],
    )

    return json_response(200, result)

def validate_reassessment_request(data, original_audit):
    """Validate reassessment inputs and corrective actions."""

    try:
        require_fields(
            data,
            ["audit_id", "corrective_actions"],
        )

        validate_identifier(
            data["audit_id"],
            "audit_id",
        )

        validate_audit_request(data)

    except APIError as exc:
        raise APIError(
            400,
            "INVALID_REASSESSMENT",
            exc.message,
        ) from exc

    if data["audit_id"] != original_audit["audit_id"]:
        raise APIError(
            400,
            "INVALID_REASSESSMENT",
            "Original audit ID mismatch.",
        )

    if data["object_key"] == original_audit["object_key"]:
        raise APIError(
            400,
            "INVALID_REASSESSMENT",
            "A new room image is required.",
        )

    actions = data["corrective_actions"]

    if not isinstance(actions, list) or len(actions) > 100:
        raise APIError(
            400,
            "INVALID_REASSESSMENT",
            "Invalid corrective actions.",
        )

    valid_hazard_ids = {
        hazard["hazard_id"]
        for hazard in original_audit["hazards"]
    }

    seen_ids = set()

    for action in actions:
        if not isinstance(action, dict):
            raise APIError(
                400,
                "INVALID_REASSESSMENT",
                "Invalid corrective action.",
            )

        hazard_id = action.get("hazard_id")
        action_taken = action.get("action_taken")

        if (
            not isinstance(hazard_id, str)
            or hazard_id not in valid_hazard_ids
        ):
            raise APIError(
                400,
                "INVALID_REASSESSMENT",
                "Unknown corrective action hazard ID.",
            )

        if hazard_id in seen_ids:
            raise APIError(
                400,
                "INVALID_REASSESSMENT",
                "Duplicate corrective action.",
            )

        seen_ids.add(hazard_id)

        if (
            not isinstance(action_taken, str)
            or not action_taken.strip()
            or len(action_taken) > 1000
        ):
            raise APIError(
                400,
                "INVALID_REASSESSMENT",
                "Invalid corrective action description.",
            )

    return data

def handle_reassess(event):
    """Perform and store a before-and-after reassessment."""

    user_id = get_authenticated_user(event)

    data = parse_request_body(event)

    require_fields(data, ["audit_id"])

    validate_identifier(
        data["audit_id"],
        "audit_id",
    )

    original_audit = get_audit(data["audit_id"])
    validate_resource_owner(original_audit, user_id)

    validate_reassessment_request(
        data,
        original_audit,
    )
    validate_upload_owner(
        data["object_key"],
        user_id,
    )
    new_assessment = build_assessment(data)

    verified_resolutions = evaluate_resolution_evidence(
        original_audit,
        new_assessment,
    )

    reassessment = run_reassessment(
        original_audit,
        new_assessment,
        verified_resolutions=verified_resolutions,
        updated_request_data=data,
    )

    updated_assessment = prepare_updated_assessment(
        original_audit,
        new_assessment,
        reassessment,
    )

    new_audit = {
        "status": "success",
        "audit_id": f"audit_{uuid4().hex}",
        "created_at": datetime.now(
            timezone.utc
        ).isoformat(),
        "object_key": data["object_key"],
        **updated_assessment,
    }

    response = build_reassessment_response(
        original_audit,
        new_audit,
        reassessment,
    )

    new_record = {
        **new_audit,
        "request_data": data,
        "original_audit_id": original_audit["audit_id"],
        "reassessment_id": reassessment["reassessment_id"],
    }

    new_record["owner_id"] = user_id

    save_reassessment_atomic(
        original_audit,
        new_record,
        response,
    )

    return json_response(200, response)

def build_public_audit_response(audit):
    """Return public audit fields without internal storage metadata."""

    history = []

    for item in audit.get("reassessment_history", []):
        history.append({
            "reassessment_id": item["reassessment_id"],
            "new_audit_id": item["new_audit_id"],
            "created_at": item["created_at"],
            "risk_trend": item["comparison"]["changes"][
                "risk_trend"
            ],
        })

    return {
        "status": "success",
        "audit_id": audit["audit_id"],
        "audit_status": audit["audit_status"],
        "created_at": audit["created_at"],
        "updated_at": audit.get(
            "updated_at",
            audit["created_at"],
        ),
        "object_key": audit["object_key"],
        "image_access": generate_presigned_view_url(
            audit["object_key"],
            version_id=audit.get("image_version_id"),
        ),
        "overall_risk": audit["overall_risk"],
        "summary": audit["summary"],
        "hazards": audit["hazards"],
        "electrical_analysis": audit["electrical_analysis"],
        "clarification_questions": audit.get(
            "clarification_questions", []
        ),
        "limitations": audit.get("limitations", []),
        "reassessment_history": history,
    }

def handle_get_audit(audit_id, event):
    user_id = get_authenticated_user(event)
    """Retrieve the latest saved audit report."""

    validate_identifier(audit_id, "audit_id")

    try:
        audit = get_audit(audit_id)
        validate_resource_owner(audit, user_id)
        response = build_public_audit_response(audit)

    except AuditNotFoundError as exc:
        raise APIError(
            404,
            "AUDIT_NOT_FOUND",
            "The requested audit could not be found.",
        ) from exc

    except StorageError as exc:
        raise APIError(
            500,
            "AUDIT_RETRIEVAL_FAILED",
            "Unable to retrieve the audit at this time.",
        ) from exc

    return json_response(200, response)

def dispatch_request(event):
    """Route API Gateway requests to the appropriate handler."""

    request_context = event.get("requestContext", {})
    http_context = request_context.get("http", {})

    method = (
        http_context.get("method")
        or event.get("httpMethod")
        or ""
    ).upper()

    path = (
        event.get("rawPath")
        or event.get("path")
        or "/"
    )

    path = path.rstrip("/") or "/"

    if method == "OPTIONS":
        return json_response(200, {})

    if method == "GET" and path == "/health":
        return handle_health()

    if method == "POST" and path == "/upload-url":
        return handle_upload_url(event)

    if method == "POST" and path == "/audit":
        return handle_audit(event)

    if method == "POST" and path == "/verify":
        return handle_verify(event)

    if method == "POST" and path == "/reassess":
        return handle_reassess(event)

    if method == "GET" and path.startswith("/audit/"):
        audit_id = path[len("/audit/"):]

        if audit_id and "/" not in audit_id:
            return handle_get_audit(audit_id, event)

    raise APIError(
        404,
        "ROUTE_NOT_FOUND",
        "The requested endpoint does not exist.",
    )

def lambda_handler(event, context):
    """Main AWS Lambda entry point."""

    request_id = getattr(
        context,
        "aws_request_id",
        None,
    )

    try:
        return dispatch_request(event)
    
    except AuthenticationError:
        return error_response(
            401,
            "UNAUTHORIZED",
            "Authentication is required.",
            request_id=request_id,
        )

    except AuthorizationError:
        return error_response(
            403,
            "ACCESS_DENIED",
            "Access to this resource is denied.",
            request_id=request_id,
        )

    except APIError as exc:
        return error_response(
            exc.status_code,
            exc.code,
            exc.message,
            details=exc.details,
            request_id=request_id,
        )

    except AuditNotFoundError:
        return error_response(
            404,
            "AUDIT_NOT_FOUND",
            "The requested audit could not be found.",
            request_id=request_id,
        )

    except AuditConflictError:
        return error_response(
            409,
            "AUDIT_CONFLICT",
            "The audit has changed. Refresh and try again.",
            request_id=request_id,
        )

    except BedrockAnalysisError:
        return error_response(
            502,
            "AI_ANALYSIS_FAILED",
            "Unable to complete the AI analysis.",
            request_id=request_id,
        )

    except StorageError:
        return error_response(
            500,
            "STORAGE_ERROR",
            "Unable to complete the storage operation.",
            request_id=request_id,
        )

    except Exception as exc:
        logger.error(
            "Unexpected API failure. Request ID: %s, Type: %s",
            request_id,
            type(exc).__name__,
        )

        return error_response(
            500,
            "INTERNAL_ERROR",
            "An unexpected error occurred.",
            request_id=request_id,
        )

