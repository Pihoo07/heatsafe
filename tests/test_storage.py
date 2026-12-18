from decimal import Decimal
from io import BytesIO
from unittest.mock import Mock

import pytest
from botocore.exceptions import ClientError

from backend.storage import (
    StorageError,
    AuditNotFoundError,
    AuditConflictError,
    validate_upload_request,
    sanitize_file_name,
    generate_upload_key,
    generate_presigned_upload_url,
    validate_object_key,
    retrieve_uploaded_image,
    to_dynamodb,
    from_dynamodb,
    save_audit,
    get_audit,
    update_audit,
    save_reassessment,
)


def test_valid_upload_request():
    validate_upload_request(
        "room.jpg", "image/jpeg", 2048000
    )


@pytest.mark.parametrize(
    "name,content_type,size",
    [
        ("", "image/jpeg", 100),
        ("room.jpg", "image/jpeg", 0),
        ("room.jpg", "image/jpeg", 6000000),
        ("room.pdf", "application/pdf", 100),
        ("room.jpg", "image/jpeg", True),
    ],
)
def test_invalid_upload_request(name, content_type, size):
    with pytest.raises(StorageError):
        validate_upload_request(
            name, content_type, size
        )


def test_sanitize_file_name():
    assert sanitize_file_name(
        "../../Living Room.jpg",
        "image/jpeg",
    ) == "Living_Room.jpg"


def test_unique_upload_keys():
    first = generate_upload_key(
        "room.jpg", "image/jpeg", 100
    )

    second = generate_upload_key(
        "room.jpg", "image/jpeg", 100
    )

    assert first["object_key"] != second["object_key"]


def test_presigned_upload_url():
    client = Mock()

    client.generate_presigned_url.return_value = (
        "https://example.com/mock-upload"
    )

    result = generate_presigned_upload_url(
        "room.jpg",
        "image/jpeg",
        100,
        bucket_name="test-bucket",
        client=client,
    )

    assert result["expires_in"] == 300
    assert result["upload_method"] == "PUT"
    assert result["headers"]["Content-Type"] == "image/jpeg"

    client.generate_presigned_url.assert_called_once()


def test_invalid_object_key():
    with pytest.raises(StorageError):
        validate_object_key("../../private.jpg")


def test_retrieve_uploaded_image():
    key = generate_upload_key(
        "room.jpg", "image/jpeg", 10
    )["object_key"]

    client = Mock()
    body = BytesIO(b"1234567890")

    client.get_object.return_value = {
        "ContentLength": 10,
        "ContentType": "image/jpeg",
        "Body": body,
    }

    result = retrieve_uploaded_image(
        key, "test-bucket", client
    )

    assert result["file_size"] == 10
    assert result["bytes"] == b"1234567890"
    assert body.closed


def test_oversized_uploaded_image():
    key = generate_upload_key(
        "room.jpg", "image/jpeg", 10
    )["object_key"]

    client = Mock()
    body = BytesIO(b"test")

    client.get_object.return_value = {
        "ContentLength": 6000000,
        "ContentType": "image/jpeg",
        "Body": body,
    }

    with pytest.raises(StorageError):
        retrieve_uploaded_image(
            key, "test-bucket", client
        )

    assert body.closed


def test_invalid_uploaded_content_type():
    key = generate_upload_key(
        "room.jpg", "image/jpeg", 4
    )["object_key"]

    client = Mock()

    client.get_object.return_value = {
        "ContentLength": 4,
        "ContentType": "application/pdf",
        "Body": BytesIO(b"test"),
    }

    with pytest.raises(StorageError):
        retrieve_uploaded_image(
            key, "test-bucket", client
        )


def test_dynamodb_serialization():
    result = to_dynamodb({
        "current": 15.22,
        "marker": {"x": 0.25},
        "values": [1.5, True, None],
    })

    assert result["current"] == Decimal("15.22")
    assert result["marker"]["x"] == Decimal("0.25")
    assert result["values"][0] == Decimal("1.5")


def test_dynamodb_round_trip():
    original = {
        "current": 15.22,
        "power": 3500,
        "verified": False,
        "marker": {"x": 0.25},
    }

    assert from_dynamodb(
        to_dynamodb(original)
    ) == original


def test_save_audit():
    table = Mock()

    result = save_audit(
        {
            "audit_id": "audit_test",
            "hazards": [],
        },
        table=table,
    )

    assert result["version"] == 1
    assert "created_at" in result
    assert "updated_at" in result

    table.put_item.assert_called_once()

    assert table.put_item.call_args.kwargs[
        "ConditionExpression"
    ] == "attribute_not_exists(audit_id)"


def test_get_audit():
    table = Mock()

    table.get_item.return_value = {
        "Item": {
            "audit_id": "audit_test",
            "version": Decimal("1"),
        }
    }

    result = get_audit("audit_test", table=table)

    assert result["version"] == 1


def test_missing_audit():
    table = Mock()
    table.get_item.return_value = {}

    with pytest.raises(AuditNotFoundError):
        get_audit("missing", table=table)


def test_update_audit():
    table = Mock()

    result = update_audit(
        {
            "audit_id": "audit_test",
            "overall_risk": "medium",
        },
        expected_version=1,
        table=table,
    )

    assert result["version"] == 2

    assert table.put_item.call_args.kwargs[
        "ExpressionAttributeValues"
    ] == {":expected": 1}


def test_audit_version_conflict():
    table = Mock()

    table.put_item.side_effect = ClientError(
        {
            "Error": {
                "Code": "ConditionalCheckFailedException",
                "Message": "Version conflict",
            }
        },
        "PutItem",
    )

    with pytest.raises(AuditConflictError):
        update_audit(
            {"audit_id": "audit_test"},
            expected_version=1,
            table=table,
        )


def test_save_reassessment():
    table = Mock()

    table.get_item.return_value = {
        "Item": {
            "audit_id": "audit_test",
            "version": 1,
            "hazards": [],
        }
    }

    result = save_reassessment(
        "audit_test",
        {
            "reassessment_id": "reassessment_test",
            "original_audit_id": "audit_test",
            "current_risk": "medium",
        },
        table=table,
    )

    assert len(result["reassessment_history"]) == 1
    assert result["version"] == 2
    assert result["latest_reassessment_id"] == (
        "reassessment_test"
    )


def test_reassessment_audit_mismatch():
    with pytest.raises(StorageError):
        save_reassessment(
            "audit_test",
            {
                "reassessment_id": "reassessment_test",
                "original_audit_id": "different_audit",
            },
            table=Mock(),
        )