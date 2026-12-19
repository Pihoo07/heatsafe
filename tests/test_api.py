import json
from unittest.mock import patch

from backend.app import handle_audit
from backend.storage import generate_upload_key
from backend.storage import generate_owned_upload_key

def authenticated_context(user_id="user_001"):
    return {
        "authorizer": {
            "jwt": {
                "claims": {
                    "sub": user_id,
                }
            }
        }
    }

def sample_audit_request():
    return {
        "object_key": generate_upload_key(
            "room.jpg", "image/jpeg", 100
        )["object_key"],

        "room": {
            "room_type": "bedroom",
            "room_size": "medium",
        },

        "heating_devices": [
            {
                "device_id": "device_001",
                "device_type": "electric_room_heater",
                "device_name": "Room Heater",
                "power_watts": 2000,
                "quantity": 1,
                "connection_type": "extension_board",
                "connection_id": "connection_001",
                "used_while_sleeping": False,
            }
        ],

        "electrical": {
            "supply_voltage": 230,
            "connections": [
                {
                    "connection_id": "connection_001",
                    "connection_type": "extension_board",
                    "rated_current_amps": 6,
                    "other_connected_devices": [
                        {
                            "device_name": "Electric Kettle",
                            "power_watts": 1500,
                            "quantity": 1,
                        }
                    ],
                }
            ],
        },

        "ventilation": {
            "windows_present": True,
            "windows_open": False,
            "exhaust_fan_present": False,
            "room_closed_during_heating": True,
            "carbon_monoxide_alarm_present": None,
        },
    }


def test_complete_audit_pipeline():
    data = sample_audit_request()

    data["object_key"] = generate_owned_upload_key(
        "user_001",
        "room.jpg",
        "image/jpeg",
    )["object_key"]

    visual_result = {
        "image_quality": "clear",
        "observations": [
            {
                "trigger": "combustible_near_heater",
                "confidence": "medium",
                "evidence": [
                    "A curtain appears close to the heater."
                ],
                "marker": {
                    "type": "bounding_box",
                    "x": 0.6,
                    "y": 0.2,
                    "width": 0.2,
                    "height": 0.4,
                },
            }
        ],
        "limitations": [],
    }

    with (
        patch(
            "backend.app.generate_presigned_view_url",
            return_value={
                "view_url": "https://example.com/view-image",
                "expires_in": 300,
            },
        ),
        patch(
            "backend.app.retrieve_uploaded_image",
            return_value={
                "bytes": b"mock-image",
                "version_id": "version_001",
                },
            ),
        patch(
            "backend.app.analyze_room_image",
            return_value=visual_result,
        ),
        patch("backend.app.save_audit") as mock_save,
    ):

        response = handle_audit({
            "requestContext": authenticated_context(),
            "body": json.dumps(data),
        })

    result = json.loads(response["body"])

    assert response["statusCode"] == 200
    assert result["status"] == "success"
    assert result["overall_risk"] == "critical"
    assert result["audit_status"] == "awaiting_verification"

    assert result["summary"]["total_hazards"] == 3
    assert result["summary"]["critical"] == 1
    assert result["summary"]["high"] == 2

    assert result["image_access"]["expires_in"] == 300

    assert result["image_access"]["view_url"] == (
        "https://example.com/view-image"
    )

    assert result["reassessment_history"] == []

    connection = result["electrical_analysis"]["connections"][0]

    assert connection["connected_power_watts"] == 3500
    assert connection["estimated_current_amps"] == 15.22
    assert connection["load_status"] == "overloaded"

    assert len(result["clarification_questions"]) == 1
    assert len(result["limitations"]) > 0

    assert "request_data" not in result
    assert "assessment_complete" not in result

    mock_save.assert_called_once()

    saved_record = mock_save.call_args.args[0]

    assert "image_access" not in saved_record

    assert saved_record["request_data"] == data
    assert saved_record["audit_id"] == result["audit_id"]
    saved_record = mock_save.call_args.args[0]

    assert saved_record["owner_id"] == "user_001"
    assert saved_record["image_version_id"] == "version_001"

    assert "owner_id" not in json.loads(response["body"])

def test_verification_endpoint():
    from backend.app import handle_verify
    from backend.rule_engine import (
        create_hazard,
        generate_clarification_questions,
    )

    hazard = create_hazard(
        "FIRE_001",
        evidence=["A curtain appears close to the heater."],
        confidence="medium",
    )

    questions = generate_clarification_questions(
        [hazard]
    )

    audit = {
        "audit_id": "audit_test",
        "owner_id": "user_001",
        "version": 1,
        "audit_status": "awaiting_verification",
        "assessment_complete": True,
        "hazards": [hazard],
        "clarification_questions": questions,
        "limitations": [],
    }

    request = {
        "audit_id": "audit_test",
        "answers": [
            {
                "question_id": questions[0]["question_id"],
                "answer": "yes",
            }
        ],
    }

    with (
        patch(
            "backend.app.get_audit",
            return_value=audit,
        ),
        patch(
            "backend.app.update_audit"
        ) as mock_update,
    ):
        response = handle_verify({
            "requestContext": authenticated_context(),
            "body": json.dumps(request),
        })

    result = json.loads(response["body"])

    assert response["statusCode"] == 200
    assert result["status"] == "success"
    assert result["audit_status"] == "completed"
    assert result["overall_risk"] == "high"

    updated_hazard = result["updated_hazards"][0]

    assert updated_hazard["finding_status"] == "user_confirmed"
    assert updated_hazard["confidence"] == "high"
    assert updated_hazard["verification_required"] is False

    assert hazard["evidence"][0] in updated_hazard["evidence"]
    assert result["remaining_questions"] == []
    assert result["summary"]["pending_verification"] == 0

    assert result["verification_summary"][
        "hazards_confirmed"
    ] == 1

    mock_update.assert_called_once()

    saved_audit = mock_update.call_args.args[0]

    assert saved_audit["audit_status"] == "completed"
    assert saved_audit["hazards"][0][
        "finding_status"
    ] == "user_confirmed"

    assert mock_update.call_args.kwargs[
        "expected_version"
    ] == 1

    assert hazard["finding_status"] == "unverified"

def test_reassessment_endpoint():
    from backend.app import handle_reassess
    from backend.rule_engine import (
        create_hazard,
        generate_hazard_summary,
    )

    previous_hazard = create_hazard(
        "FIRE_001",
        evidence=["Curtain appears close to heater."],
        confidence="medium",
        marker={
            "type": "bounding_box",
            "x": 0.6,
            "y": 0.2,
            "width": 0.2,
            "height": 0.4,
        },
    )

    original_audit = {
        "audit_id": "audit_original",
        "owner_id": "user_001",
        "object_key": generate_owned_upload_key(
            "user_001",
            "before.jpg",
            "image/jpeg",
        )["object_key"],
        "version": 1,
        "image_version_id": "version_before_001",
        "overall_risk": "high",
        "assessment_complete": True,
        "hazards": [previous_hazard],
        "summary": generate_hazard_summary(
            [previous_hazard]
        ),
        "electrical_analysis": {
            "status": "completed",
            "connections": [],
        },
    }

    data = sample_audit_request()
    data["object_key"] = generate_owned_upload_key(
        "user_001",
        "after.jpg",
        "image/jpeg",
    )["object_key"]

    data["audit_id"] = original_audit["audit_id"]

    data["corrective_actions"] = [
        {
            "hazard_id": previous_hazard["hazard_id"],
            "action_taken": "Moved the curtain away.",
        }
    ]

    new_assessment = {
        "audit_status": "completed",
        "overall_risk": "no_hazards_detected",
        "assessment_complete": True,
        "image_version_id": "version_after_001",
        "hazards": [],
        "summary": generate_hazard_summary([]),
        "clarification_questions": [],
        "electrical_analysis": {
            "status": "completed",
            "connections": [],
        },
        "limitations": [],
    }

    with (
        patch(
            "backend.app.get_audit",
            return_value=original_audit,
        ),
        patch(
            "backend.app.build_assessment",
            return_value=new_assessment,
        ),
        patch(
            "backend.app.save_reassessment_atomic"
        ) as mock_atomic,
    ):
        response = handle_reassess({
            "requestContext": authenticated_context(),
            "body": json.dumps(data),
        })

    result = json.loads(response["body"])

    assert response["statusCode"] == 200
    assert result["status"] == "success"

    assert result["original_audit_id"] == "audit_original"
    assert result["new_audit_id"] != "audit_original"

    changes = result["comparison"]["changes"]

    assert changes["addressed_hazards"] == 0
    assert changes["uncertain_hazards"] == 1
    assert changes["risk_trend"] == "undetermined"

    assert result["comparison"]["after"][
        "overall_risk"
    ] == "high"

    assert result["audit_status"] == "awaiting_verification"

    mock_atomic.assert_called_once()

    saved_original, saved_audit, saved_response = (
        mock_atomic.call_args.args
    )

    assert saved_original == original_audit

    assert saved_audit["owner_id"] == "user_001"
    assert saved_audit["image_version_id"] == (
        "version_after_001"
    )

    assert saved_original["image_version_id"] == (
        "version_before_001"
    )

    assert saved_audit["object_key"] == data["object_key"]

    assert saved_original["object_key"] != (
        saved_audit["object_key"]
    )

    assert saved_audit["original_audit_id"] == (
        original_audit["audit_id"]
    )

    assert saved_audit["audit_id"] == result["new_audit_id"]

    assert saved_audit["reassessment_id"] == (
        result["reassessment_id"]
    )

    assert saved_response == result

    assert len(saved_audit["hazards"]) == 1

    retained = saved_audit["hazards"][0]

    assert retained["marker"] is None
    assert retained["severity"] == "high"
    assert retained["verification_required"] is True

    assert retained["hazard_id"] != (
        previous_hazard["hazard_id"]
    )

    assert previous_hazard["marker"] is not None

def test_get_audit_endpoint():
    from backend.app import handle_get_audit
    from backend.rule_engine import generate_hazard_summary

    audit = {
        "audit_id": "audit_001",
        "owner_id": "user_001",
        "audit_status": "completed",
        "created_at": "2026-12-18T10:00:00+00:00",
        "updated_at": "2026-12-18T10:05:00+00:00",
        "object_key": sample_audit_request()["object_key"],
        "image_version_id": "version_001",
        "overall_risk": "no_hazards_detected",
        "summary": generate_hazard_summary([]),
        "hazards": [],
        "electrical_analysis": {
            "status": "completed",
            "connections": [],
        },
        "clarification_questions": [],
        "limitations": [],
        "version": 2,
        "assessment_complete": True,
        "request_data": sample_audit_request(),
        "reassessment_history": [
            {
                "reassessment_id": "reassessment_001",
                "new_audit_id": "audit_002",
                "created_at": "2026-12-18T10:05:00+00:00",
                "comparison": {
                    "changes": {
                        "risk_trend": "unchanged"
                    }
                },
            }
        ],
    }

    image_access = {
        "view_url": "https://example.com/view-image",
        "expires_in": 300,
    }

    with (
        patch(
            "backend.app.get_audit",
            return_value=audit,
        ) as mock_get,
        patch(
            "backend.app.generate_presigned_view_url",
            return_value=image_access,
        ) as mock_url,
        patch(
            "backend.app.analyze_room_image"
        ) as mock_ai,
    ):
        response = handle_get_audit(
            "audit_001",
            {"requestContext": authenticated_context()},
        )

    result = json.loads(response["body"])

    assert response["statusCode"] == 200
    assert result["status"] == "success"
    assert result["audit_id"] == "audit_001"
    assert result["audit_status"] == "completed"
    assert result["updated_at"] == audit["updated_at"]
    assert result["image_access"] == image_access
    assert result["hazards"] == []
    assert result["clarification_questions"] == []

    assert "version" not in result
    assert "request_data" not in result
    assert "assessment_complete" not in result
    assert "image_version_id" not in result

    assert result["reassessment_history"] == [
        {
            "reassessment_id": "reassessment_001",
            "new_audit_id": "audit_002",
            "created_at": "2026-12-18T10:05:00+00:00",
            "risk_trend": "unchanged",
        }
    ]

    mock_get.assert_called_once_with("audit_001")
    mock_url.assert_called_once_with(
        audit["object_key"],
        version_id="version_001",
    )
    mock_ai.assert_not_called()


def test_get_audit_not_found():
    import pytest
    from backend.app import handle_get_audit, APIError
    from backend.storage import AuditNotFoundError

    with patch(
        "backend.app.get_audit",
        side_effect=AuditNotFoundError("Audit not found."),
    ):
        with pytest.raises(APIError) as exc:
            handle_get_audit(
                "audit_missing",
                {"requestContext": authenticated_context()},
            )

    assert exc.value.status_code == 404
    assert exc.value.code == "AUDIT_NOT_FOUND"


def test_get_audit_storage_failure():
    import pytest
    from backend.app import handle_get_audit, APIError
    from backend.storage import StorageError

    with patch(
        "backend.app.get_audit",
        side_effect=StorageError("Storage unavailable."),
    ):
        with pytest.raises(APIError) as exc:
            handle_get_audit(
                "audit_001",
                {"requestContext": authenticated_context()},
            )

    assert exc.value.status_code == 500
    assert exc.value.code == "AUDIT_RETRIEVAL_FAILED"

def test_lambda_health_rest_api():
    from backend.app import lambda_handler

    response = lambda_handler({
        "httpMethod": "GET",
        "path": "/health",
    }, None)

    result = json.loads(response["body"])

    assert response["statusCode"] == 200
    assert result["status"] == "ok"
    assert result["service"] == "heatsafe"


def test_lambda_health_http_api():
    from backend.app import lambda_handler

    response = lambda_handler({
        "rawPath": "/health",
        "requestContext": {
            "http": {"method": "GET"}
        },
    }, None)

    assert response["statusCode"] == 200


def test_lambda_unknown_route():
    from backend.app import lambda_handler

    response = lambda_handler({
        "httpMethod": "GET",
        "path": "/unknown",
    }, None)

    result = json.loads(response["body"])

    assert response["statusCode"] == 404
    assert result["status"] == "error"
    assert result["error_code"] == "ROUTE_NOT_FOUND"


def test_lambda_invalid_json():
    from backend.app import lambda_handler

    response = lambda_handler({
        "httpMethod": "POST",
        "path": "/audit",
        "requestContext": authenticated_context(),
        "body": "{invalid-json",
    }, None)

    result = json.loads(response["body"])

    assert response["statusCode"] == 400
    assert result["error_code"] == "INVALID_REQUEST"


def test_lambda_cors_preflight():
    from backend.app import lambda_handler

    response = lambda_handler({
        "httpMethod": "OPTIONS",
        "path": "/audit",
    }, None)

    assert response["statusCode"] == 200
    assert "Access-Control-Allow-Origin" in response["headers"]


def test_lambda_audit_retrieval_routing():
    from backend.app import lambda_handler

    event = {
        "httpMethod": "GET",
        "path": "/audit/audit_001",
        "requestContext": authenticated_context(),
    }

    with patch(
        "backend.app.handle_get_audit",
        return_value={"statusCode": 200},
    ) as mock_handler:

        response = lambda_handler(event, None)

    assert response["statusCode"] == 200

    mock_handler.assert_called_once_with(
        "audit_001",
        event,
    )


def test_lambda_storage_error():
    from backend.app import lambda_handler
    from backend.storage import StorageError

    with patch(
        "backend.app.handle_audit",
        side_effect=StorageError("Private storage details"),
    ):
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/audit",
        }, None)

    result = json.loads(response["body"])

    assert response["statusCode"] == 500
    assert result["error_code"] == "STORAGE_ERROR"
    assert "Private storage details" not in response["body"]


def test_lambda_bedrock_error():
    from backend.app import lambda_handler
    from backend.bedrock_service import BedrockAnalysisError

    with patch(
        "backend.app.handle_audit",
        side_effect=BedrockAnalysisError("Internal AI error"),
    ):
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/audit",
        }, None)

    result = json.loads(response["body"])

    assert response["statusCode"] == 502
    assert result["error_code"] == "AI_ANALYSIS_FAILED"
    assert result["retryable"] is True


def test_lambda_unexpected_error():
    from backend.app import lambda_handler
    from types import SimpleNamespace

    context = SimpleNamespace(
        aws_request_id="request_test_001"
    )

    with patch(
        "backend.app.handle_audit",
        side_effect=RuntimeError("Sensitive internal details"),
    ):
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/audit",
        }, context)

    result = json.loads(response["body"])

    assert response["statusCode"] == 500
    assert result["error_code"] == "INTERNAL_ERROR"
    assert result["request_id"] == "request_test_001"
    assert "Sensitive internal details" not in response["body"]

def test_oversized_request_body():
    from backend.app import lambda_handler

    response = lambda_handler({
        "httpMethod": "POST",
        "path": "/audit",
        "requestContext": authenticated_context(),
        "body": json.dumps({"data": "x" * 262145}),
    }, None)

    result = json.loads(response["body"])

    assert response["statusCode"] == 413
    assert result["error_code"] == "FILE_TOO_LARGE"


def test_invalid_numeric_values():
    import pytest
    from backend.app import (
        validate_positive_number,
        APIError,
    )

    invalid_values = [
        0,
        -100,
        True,
        False,
        1e-300,
        float("inf"),
        float("-inf"),
        float("nan"),
        "2000",
        100001,
        [],
        {},
    ]

    for value in invalid_values:
        with pytest.raises(APIError) as exc:
            validate_positive_number(
                value,
                "power_watts",
                100000,
            )

        assert exc.value.status_code == 400
        assert exc.value.code == "INVALID_REQUEST"


def test_valid_numeric_values():
    from backend.app import validate_positive_number

    for value in [None, 0.001, 1, 2000, 230.5, 100000]:
        validate_positive_number(
            value,
            "power_watts",
            100000,
        )


def test_nonfinite_json_input():
    from backend.app import lambda_handler

    response = lambda_handler({
        "httpMethod": "POST",
        "path": "/audit",
        "requestContext": authenticated_context(),
        "body": '{"power_watts": NaN}',
    }, None)

    result = json.loads(response["body"])

    assert response["statusCode"] == 400
    assert result["error_code"] == "INVALID_REQUEST"


def test_base64_request_rejected():
    from backend.app import lambda_handler

    response = lambda_handler({
        "httpMethod": "POST",
        "path": "/audit",
        "requestContext": authenticated_context(),
        "isBase64Encoded": True,
        "body": "e30=",
    }, None)

    result = json.loads(response["body"])

    assert response["statusCode"] == 400
    assert result["error_code"] == "INVALID_REQUEST"

def test_audit_requires_authentication():
    from backend.app import lambda_handler

    data = sample_audit_request()

    with patch("backend.app.build_assessment") as mock_build:
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/audit",
            "body": json.dumps(data),
        }, None)

        result = json.loads(response["body"])

        assert response["statusCode"] == 401
        assert result["error_code"] == "UNAUTHORIZED"

        mock_build.assert_not_called()


def test_audit_rejects_cross_user_image():
    from backend.app import lambda_handler

    data = sample_audit_request()

    data["object_key"] = generate_owned_upload_key(
        "user_002",
        "room.jpg",
        "image/jpeg",
    )["object_key"]

    with patch("backend.app.build_assessment") as mock_build:
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/audit",
            "requestContext": authenticated_context("user_001"),
            "body": json.dumps(data),
        }, None)

        result = json.loads(response["body"])

        assert response["statusCode"] == 403
        assert result["error_code"] == "ACCESS_DENIED"

        mock_build.assert_not_called()


def test_audit_rejects_legacy_image_key():
    from backend.app import lambda_handler

    data = sample_audit_request()

    data["object_key"] = (
        "uploads/upload_" + "a" * 32 + "/room.jpg"
    )

    with patch("backend.app.build_assessment") as mock_build:
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/audit",
            "requestContext": authenticated_context(),
            "body": json.dumps(data),
        }, None)

        assert response["statusCode"] == 403

        mock_build.assert_not_called()

def test_verify_requires_authentication():
    from backend.app import lambda_handler

    with patch("backend.app.get_audit") as mock_get:
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/verify",
            "body": json.dumps({
                "audit_id": "audit_test",
                "answers": [],
            }),
        }, None)

        assert response["statusCode"] == 401

        result = json.loads(response["body"])

        assert result["error_code"] == "UNAUTHORIZED"

        mock_get.assert_not_called()


def test_verify_rejects_cross_user_audit():
    from backend.app import lambda_handler

    audit = {
        "audit_id": "audit_test",
        "owner_id": "user_002",
        "version": 1,
    }

    with (
        patch(
            "backend.app.get_audit",
            return_value=audit,
        ),
        patch(
            "backend.app.process_verification_answers"
        ) as mock_process,
        patch(
            "backend.app.update_audit"
        ) as mock_update,
    ):
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/verify",
            "requestContext": authenticated_context(
                "user_001"
            ),
            "body": json.dumps({
                "audit_id": "audit_test",
                "answers": [],
            }),
        }, None)

        assert response["statusCode"] == 403

        result = json.loads(response["body"])

        assert result["error_code"] == "ACCESS_DENIED"

        mock_process.assert_not_called()
        mock_update.assert_not_called()

def test_reassess_requires_authentication():
    from backend.app import lambda_handler

    with patch("backend.app.get_audit") as mock_get:
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/reassess",
            "body": json.dumps({
                "audit_id": "audit_original",
            }),
        }, None)

        assert response["statusCode"] == 401
        mock_get.assert_not_called()


def test_reassess_rejects_cross_user_audit():
    from backend.app import lambda_handler

    original_audit = {
        "audit_id": "audit_original",
        "owner_id": "user_002",
    }

    with (
        patch(
            "backend.app.get_audit",
            return_value=original_audit,
        ),
        patch(
            "backend.app.build_assessment"
        ) as mock_build,
    ):
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/reassess",
            "requestContext": authenticated_context(),
            "body": json.dumps({
                "audit_id": "audit_original",
            }),
        }, None)

        assert response["statusCode"] == 403
        mock_build.assert_not_called()


def test_reassess_rejects_cross_user_image():
    from backend.app import lambda_handler

    original_audit = {
        "audit_id": "audit_original",
        "owner_id": "user_001",
        "object_key": generate_owned_upload_key(
            "user_001",
            "before.jpg",
            "image/jpeg",
        )["object_key"],
        "hazards": [],
    }

    data = sample_audit_request()

    data["audit_id"] = "audit_original"
    data["corrective_actions"] = []

    data["object_key"] = generate_owned_upload_key(
        "user_002",
        "after.jpg",
        "image/jpeg",
    )["object_key"]

    with (
        patch(
            "backend.app.get_audit",
            return_value=original_audit,
        ),
        patch(
            "backend.app.build_assessment"
        ) as mock_build,
    ):
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/reassess",
            "requestContext": authenticated_context(),
            "body": json.dumps(data),
        }, None)

        assert response["statusCode"] == 403
        mock_build.assert_not_called()

def test_get_audit_requires_authentication():
    from backend.app import lambda_handler

    with patch("backend.app.get_audit") as mock_get:
        response = lambda_handler({
            "httpMethod": "GET",
            "path": "/audit/audit_001",
        }, None)

        assert response["statusCode"] == 401

        result = json.loads(response["body"])

        assert result["error_code"] == "UNAUTHORIZED"

        mock_get.assert_not_called()


def test_get_audit_rejects_cross_user_access():
    from backend.app import lambda_handler

    audit = {
        "audit_id": "audit_001",
        "owner_id": "user_002",
    }

    with (
        patch(
            "backend.app.get_audit",
            return_value=audit,
        ),
        patch(
            "backend.app.generate_presigned_view_url"
        ) as mock_url,
    ):
        response = lambda_handler({
            "httpMethod": "GET",
            "path": "/audit/audit_001",
            "requestContext": authenticated_context(
                "user_001"
            ),
        }, None)

        assert response["statusCode"] == 403

        result = json.loads(response["body"])

        assert result["error_code"] == "ACCESS_DENIED"

        mock_url.assert_not_called()

def test_lambda_reassessment_transaction_conflict():
    from backend.app import lambda_handler
    from backend.storage import AuditConflictError

    with patch(
        "backend.app.handle_reassess",
        side_effect=AuditConflictError(
            "Audit changed during reassessment."
        ),
    ):
        response = lambda_handler({
            "httpMethod": "POST",
            "path": "/reassess",
            "requestContext": authenticated_context(),
        }, None)

    assert response["statusCode"] == 409

    result = json.loads(response["body"])

    assert result["error_code"] == "AUDIT_CONFLICT"

def make_validation_test_device():
    return {
        "device_id": "device_001",
        "device_type": "electric_room_heater",
        "device_name": "Room Heater",
        "power_watts": 2000,
        "quantity": 1,
        "connection_type": "wall_socket",
        "connection_id": "connection_001",
        "used_while_sleeping": False,
    }


def test_electric_heater_rejects_non_applicable_connection():
    import pytest
    from backend.app import APIError, validate_heating_devices

    device = make_validation_test_device()
    device["connection_type"] = "not_applicable"
    device["connection_id"] = None

    with pytest.raises(APIError):
        validate_heating_devices([device])


def test_combustion_heater_rejects_electrical_connection():
    import pytest
    from backend.app import APIError, validate_heating_devices

    device = make_validation_test_device()
    device["device_type"] = "gas_heater"
    device["power_watts"] = None

    with pytest.raises(APIError):
        validate_heating_devices([device])


def test_combustion_heater_rejects_electrical_power():
    import pytest
    from backend.app import APIError, validate_heating_devices

    device = make_validation_test_device()
    device["device_type"] = "gas_heater"
    device["connection_type"] = "not_applicable"
    device["connection_id"] = None

    with pytest.raises(APIError):
        validate_heating_devices([device])


def test_valid_combustion_heater_accepted():
    from backend.app import validate_heating_devices

    device = make_validation_test_device()
    device["device_type"] = "gas_heater"
    device["connection_type"] = "not_applicable"
    device["connection_id"] = None
    device["power_watts"] = None

    validate_heating_devices([device])


def test_incomplete_electrical_device_information():
    from backend.app import is_assessment_complete

    incomplete_fields = {
        "connection_type": "unknown",
        "connection_id": None,
        "power_watts": None,
    }

    for field, value in incomplete_fields.items():
        device = make_validation_test_device()
        device[field] = value

        data = {
            "heating_devices": [device],
            "electrical": {
                "connections": [
                    {"connection_type": "wall_socket"}
                ]
            },
        }

        assert is_assessment_complete(
            data,
            {"status": "completed"},
            {"image_quality": "clear"},
        ) is False


def test_unknown_connection_prevents_complete_assessment():
    from backend.app import is_assessment_complete

    data = {
        "heating_devices": [
            make_validation_test_device()
        ],
        "electrical": {
            "connections": [
                {"connection_type": "unknown"}
            ]
        },
    }

    assert is_assessment_complete(
        data,
        {"status": "completed"},
        {"image_quality": "clear"},
    ) is False


def test_known_electrical_information_allows_completeness():
    from backend.app import is_assessment_complete

    data = {
        "heating_devices": [
            make_validation_test_device()
        ],
        "electrical": {
            "connections": [
                {"connection_type": "wall_socket"}
            ]
        },
    }

    assert is_assessment_complete(
        data,
        {"status": "completed"},
        {"image_quality": "clear"},
    ) is True

def make_ai_fallback_test_data():
    return {
        "object_key": "test-image.jpg",
        "heating_devices": [
            make_validation_test_device()
        ],
        "electrical": {
            "supply_voltage": 230,
            "connections": [
                {
                    "connection_id": "connection_001",
                    "connection_type": "wall_socket",
                    "rated_current_amps": 16,
                    "other_connected_devices": [],
                }
            ],
        },
        "ventilation": {
            "windows_present": True,
            "windows_open": True,
            "exhaust_fan_present": False,
            "room_closed_during_heating": False,
            "carbon_monoxide_alarm_present": True,
        },
    }


def test_ai_failure_preserves_electrical_overload():
    from unittest.mock import patch
    from backend.app import build_assessment
    from backend.bedrock_service import BedrockAnalysisError

    data = make_ai_fallback_test_data()

    data["electrical"]["connections"][0][
        "rated_current_amps"
    ] = 6

    with patch(
        "backend.app.retrieve_uploaded_image",
        return_value={
            "bytes": b"mock-image",
            "version_id": "version_001",
        },
    ), patch(
        "backend.app.analyze_room_image",
        side_effect=BedrockAnalysisError("Unavailable"),
    ):
        result = build_assessment(data)

    assert result["overall_risk"] == "critical"
    assert result["assessment_complete"] is False

    assert any(
        "ELEC_001" in hazard["rule_ids"]
        for hazard in result["hazards"]
    )


def test_ai_failure_without_hazards_is_undetermined():
    from unittest.mock import patch
    from backend.app import build_assessment
    from backend.bedrock_service import BedrockAnalysisError

    data = make_ai_fallback_test_data()

    with patch(
        "backend.app.retrieve_uploaded_image",
        return_value={
            "bytes": b"mock-image",
            "version_id": "version_001",
        },
    ), patch(
        "backend.app.analyze_room_image",
        side_effect=BedrockAnalysisError("Unavailable"),
    ):
        result = build_assessment(data)

    assert result["overall_risk"] == "undetermined"
    assert result["assessment_complete"] is False
    assert result["hazards"] == []


def test_ai_failure_reports_explicit_limitation():
    from unittest.mock import patch
    from backend.app import build_assessment
    from backend.bedrock_service import BedrockAnalysisError

    data = make_ai_fallback_test_data()

    with patch(
        "backend.app.retrieve_uploaded_image",
        return_value={
            "bytes": b"mock-image",
            "version_id": "version_001",
        },
    ), patch(
        "backend.app.analyze_room_image",
        side_effect=BedrockAnalysisError("Unavailable"),
    ):
        result = build_assessment(data)

    assert any(
        "AI visual analysis could not be completed"
        in limitation
        for limitation in result["limitations"]
    )

    assert result["image_version_id"] == "version_001"


def test_invalid_image_does_not_trigger_fallback():
    import pytest
    from unittest.mock import patch
    from backend.app import APIError, build_assessment
    from backend.bedrock_service import InvalidImageError

    data = make_ai_fallback_test_data()

    with patch(
        "backend.app.retrieve_uploaded_image",
        return_value={
            "bytes": b"corrupted-image",
            "version_id": "version_001",
        },
    ), patch(
        "backend.app.analyze_room_image",
        side_effect=InvalidImageError("Corrupted image"),
    ), patch(
        "backend.app.analyze_electrical"
    ) as mock_electrical:

        with pytest.raises(APIError) as exc_info:
            build_assessment(data)

        assert exc_info.value.status_code == 400
        assert exc_info.value.code == "INVALID_FILE"

        mock_electrical.assert_not_called()