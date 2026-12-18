from decimal import Decimal
from io import BytesIO
from unittest.mock import Mock, patch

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
    save_reassessment_atomic,
    validate_record_size,
    MAX_AUDIT_RECORD_SIZE,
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
        user_id="user_001",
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
        "VersionId": "version_001",
    }

    result = retrieve_uploaded_image(
        key, "test-bucket", client
    )

    assert result["file_size"] == 10
    assert result["bytes"] == b"1234567890"
    assert result["version_id"] == "version_001"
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
        "VersionId": "version_001",
    }

    with pytest.raises(
        StorageError,
        match="Invalid uploaded file size",
    ):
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
        "VersionId": "version_001",
    }

    with pytest.raises(
        StorageError,
        match="Invalid uploaded content type",
    ):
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


def test_generate_presigned_view_url():
    from unittest.mock import Mock
    from backend.storage import generate_presigned_view_url

    client = Mock()

    client.generate_presigned_url.return_value = (
        "https://example.com/temporary-view-url"
    )

    object_key = (
        "uploads/upload_"
        + "a" * 32
        + "/room.jpg"
    )

    result = generate_presigned_view_url(
        object_key,
        bucket_name="heatsafe-test-bucket",
        client=client,
        version_id="version_001",
    )

    assert result == {
        "view_url": "https://example.com/temporary-view-url",
        "expires_in": 300,
    }

    client.generate_presigned_url.assert_called_once_with(
        ClientMethod="get_object",
        Params={
            "Bucket": "heatsafe-test-bucket",
            "Key": object_key,
            "VersionId": "version_001",
        },
        ExpiresIn=300,
        HttpMethod="GET",
    )


def test_view_url_rejects_invalid_object_key():
    import pytest
    from unittest.mock import Mock
    from backend.storage import (
        generate_presigned_view_url,
        StorageError,
    )

    client = Mock()

    with pytest.raises(StorageError):
        generate_presigned_view_url(
            "../private/image.jpg",
            bucket_name="heatsafe-test-bucket",
            client=client,
            version_id="version_001",
        )

    client.generate_presigned_url.assert_not_called()


def test_view_url_handles_s3_failure():
    import pytest
    from unittest.mock import Mock
    from botocore.exceptions import ClientError
    from backend.storage import (
        generate_presigned_view_url,
        StorageError,
    )

    client = Mock()

    client.generate_presigned_url.side_effect = ClientError(
        {
            "Error": {
                "Code": "AccessDenied",
                "Message": "Access denied",
            }
        },
        "GetObject",
    )

    object_key = (
        "uploads/upload_"
        + "a" * 32
        + "/room.jpg"
    )

    with pytest.raises(StorageError):
        generate_presigned_view_url(
            object_key,
            bucket_name="heatsafe-test-bucket",
            client=client,
            version_id="version_001",
        )

from unittest.mock import Mock

from backend.auth import AuthorizationError

from backend.storage import (
    get_owner_upload_prefix,
    generate_owned_upload_key,
    validate_upload_owner,
    validate_object_key,
    generate_presigned_upload_url,
)


def test_owner_prefix_is_deterministic():
    first = get_owner_upload_prefix("user_001")
    second = get_owner_upload_prefix("user_001")

    assert first == second
    assert first.startswith("uploads/user_")
    assert "user_001" not in first


def test_different_users_have_different_prefixes():
    assert (
        get_owner_upload_prefix("user_001")
        != get_owner_upload_prefix("user_002")
    )


def test_owned_upload_key_is_valid():
    result = generate_owned_upload_key(
        "user_001",
        "room.jpg",
        "image/jpeg",
    )

    assert result["object_key"].startswith(
        get_owner_upload_prefix("user_001")
    )

    validate_object_key(result["object_key"])


def test_upload_owner_is_allowed():
    result = generate_owned_upload_key(
        "user_001",
        "room.jpg",
        "image/jpeg",
    )

    validate_upload_owner(
        result["object_key"],
        "user_001",
    )


def test_cross_user_upload_access_denied():
    result = generate_owned_upload_key(
        "user_001",
        "room.jpg",
        "image/jpeg",
    )

    with pytest.raises(AuthorizationError):
        validate_upload_owner(
            result["object_key"],
            "user_002",
        )


def test_legacy_upload_key_access_denied():
    object_key = (
        "uploads/upload_"
        + "a" * 32
        + "/room.jpg"
    )

    with pytest.raises(AuthorizationError):
        validate_upload_owner(
            object_key,
            "user_001",
        )


def test_presigned_upload_url_uses_owner_prefix():
    client = Mock()

    client.generate_presigned_url.return_value = (
        "https://example.com/upload"
    )

    result = generate_presigned_upload_url(
        file_name="room.jpg",
        content_type="image/jpeg",
        file_size=1024,
        bucket_name="test-bucket",
        client=client,
        user_id="user_001",
    )

    assert result["object_key"].startswith(
        get_owner_upload_prefix("user_001")
    )

    validate_upload_owner(
        result["object_key"],
        "user_001",
    )

    params = (
        client.generate_presigned_url.call_args
        .kwargs["Params"]
    )

    assert params["Key"] == result["object_key"]

def test_presigned_upload_requires_user_id():
    client = Mock()

    with pytest.raises(TypeError):
        generate_presigned_upload_url(
            "room.jpg",
            "image/jpeg",
            100,
            bucket_name="test-bucket",
            client=client,
        )

    client.generate_presigned_url.assert_not_called()


@pytest.mark.parametrize("user_id", [
    None,
    "",
    " ",
    123,
])
def test_presigned_upload_rejects_invalid_user(user_id):
    client = Mock()

    with pytest.raises(StorageError):
        generate_presigned_upload_url(
            "room.jpg",
            "image/jpeg",
            100,
            bucket_name="test-bucket",
            client=client,
            user_id=user_id,
        )

    client.generate_presigned_url.assert_not_called()

def sample_atomic_reassessment():
    original = {
        "audit_id": "audit_001",
        "owner_id": "user_001",
        "version": 2,
        "reassessment_history": [],
    }

    new = {
        "audit_id": "audit_002",
        "owner_id": "user_001",
        "original_audit_id": "audit_001",
        "reassessment_id": "reassessment_001",
    }

    reassessment = {
        "reassessment_id": "reassessment_001",
        "original_audit_id": "audit_001",
        "new_audit_id": "audit_002",
        "comparison": {
            "changes": {
                "risk_trend": "improved",
            },
        },
    }

    return original, new, reassessment

def test_atomic_reassessment_success():
    original, new, reassessment = (
        sample_atomic_reassessment()
    )

    table = Mock()
    table.name = "test-audits"

    with patch("backend.storage.boto3.client") as factory:
        client = factory.return_value

        result = save_reassessment_atomic(
            original,
            new,
            reassessment,
            table=table,
        )

        client.transact_write_items.assert_called_once()

        operations = (
            client.transact_write_items.call_args
            .kwargs["TransactItems"]
        )

    assert len(operations) == 2

    put = operations[0]["Put"]
    update = operations[1]["Update"]

    assert put["TableName"] == "test-audits"
    assert update["TableName"] == "test-audits"

    assert put["Item"]["audit_id"] == {
        "S": "audit_002"
    }

    assert update["Key"]["audit_id"] == {
        "S": "audit_001"
    }

    values = update["ExpressionAttributeValues"]

    assert values[":expected"] == {"N": "2"}
    assert values[":next_version"] == {"N": "3"}
    assert values[":owner"] == {"S": "user_001"}

    assert result["version"] == 1
    assert result["reassessment_result"] == reassessment

    assert original["version"] == 2
    assert original["reassessment_history"] == []

def test_atomic_reassessment_owner_mismatch():
    original, new, reassessment = (
        sample_atomic_reassessment()
    )

    new["owner_id"] = "user_002"

    with patch("backend.storage.boto3.client") as factory:
        with pytest.raises(StorageError):
            save_reassessment_atomic(
                original,
                new,
                reassessment,
                table=Mock(),
            )

        factory.assert_not_called()


def test_atomic_reassessment_same_audit_id():
    original, new, reassessment = (
        sample_atomic_reassessment()
    )

    new["audit_id"] = original["audit_id"]

    with pytest.raises(StorageError):
        save_reassessment_atomic(
            original,
            new,
            reassessment,
            table=Mock(),
        )


def test_atomic_reassessment_invalid_version():
    original, new, reassessment = (
        sample_atomic_reassessment()
    )

    original["version"] = 0

    with pytest.raises(StorageError):
        save_reassessment_atomic(
            original,
            new,
            reassessment,
            table=Mock(),
        )

def test_atomic_reassessment_version_conflict():
    original, new, reassessment = (
        sample_atomic_reassessment()
    )

    table = Mock()
    table.name = "test-audits"

    error = ClientError(
        {
            "Error": {
                "Code": "TransactionCanceledException",
                "Message": "Transaction cancelled.",
            },
            "CancellationReasons": [
                {"Code": "None"},
                {"Code": "ConditionalCheckFailed"},
            ],
        },
        "TransactWriteItems",
    )

    with patch("backend.storage.boto3.client") as factory:
        client = factory.return_value

        client.transact_write_items.side_effect = error

        with pytest.raises(AuditConflictError):
            save_reassessment_atomic(
                original,
                new,
                reassessment,
                table=table,
            )


def test_atomic_reassessment_storage_failure():
    original, new, reassessment = (
        sample_atomic_reassessment()
    )

    table = Mock()
    table.name = "test-audits"

    error = ClientError(
        {
            "Error": {
                "Code": "InternalServerError",
                "Message": "Database unavailable.",
            },
        },
        "TransactWriteItems",
    )

    with patch("backend.storage.boto3.client") as factory:
        client = factory.return_value

        client.transact_write_items.side_effect = error

        with pytest.raises(StorageError):
            save_reassessment_atomic(
                original,
                new,
                reassessment,
                table=table,
            )

def test_record_size_accepts_valid_record():
    record = {
        "audit_id": "audit_001",
        "hazards": [],
    }

    size = validate_record_size(record)

    assert 0 < size <= MAX_AUDIT_RECORD_SIZE


def test_record_size_rejects_oversized_record():
    record = {
        "audit_id": "audit_001",
        "data": "x" * MAX_AUDIT_RECORD_SIZE,
    }

    with pytest.raises(StorageError):
        validate_record_size(record)


def test_record_size_rejects_nonfinite_numbers():
    record = {
        "audit_id": "audit_001",
        "value": float("nan"),
    }

    with pytest.raises(StorageError):
        validate_record_size(record)


def test_record_size_counts_utf8_bytes():
    record = {"text": "安全"}

    assert validate_record_size(record) == 17

def test_save_audit_rejects_oversized_record():
    table = Mock()

    audit = {
        "audit_id": "audit_001",
        "data": "x" * MAX_AUDIT_RECORD_SIZE,
    }

    with pytest.raises(StorageError):
        save_audit(audit, table=table)

    table.put_item.assert_not_called()


def test_update_audit_rejects_oversized_record():
    table = Mock()

    audit = {
        "audit_id": "audit_001",
        "data": "x" * MAX_AUDIT_RECORD_SIZE,
    }

    with pytest.raises(StorageError):
        update_audit(
            audit,
            expected_version=1,
            table=table,
        )

    table.put_item.assert_not_called()

@pytest.mark.parametrize("oversized_record", [
    "original",
    "new",
])
def test_atomic_reassessment_rejects_oversized_record(
    oversized_record,
):
    original, new, reassessment = (
        sample_atomic_reassessment()
    )

    if oversized_record == "original":
        original["data"] = "x" * MAX_AUDIT_RECORD_SIZE
    else:
        new["data"] = "x" * MAX_AUDIT_RECORD_SIZE

    with patch("backend.storage.boto3.client") as factory:
        with pytest.raises(StorageError):
            save_reassessment_atomic(
                original,
                new,
                reassessment,
                table=Mock(),
            )

        factory.assert_not_called()

@pytest.mark.parametrize("version_id", [
    None,
    "",
    "null",
    123,
])
def test_retrieve_image_rejects_invalid_version(version_id):
    key = generate_owned_upload_key(
        "user_001",
        "room.jpg",
        "image/jpeg",
    )["object_key"]

    client = Mock()
    body = BytesIO(b"1234567890")

    client.get_object.return_value = {
        "ContentLength": 10,
        "ContentType": "image/jpeg",
        "Body": body,
        "VersionId": version_id,
    }

    with pytest.raises(
        StorageError,
        match="Uploaded image version is unavailable",
    ):
        retrieve_uploaded_image(
            key,
            bucket_name="test-bucket",
            client=client,
        )

    assert body.closed

@pytest.mark.parametrize("version_id", [
    None,
    "",
    "null",
    123,
])
def test_view_url_rejects_invalid_version(version_id):
    from backend.storage import generate_presigned_view_url

    client = Mock()

    object_key = (
        "uploads/upload_"
        + "a" * 32
        + "/room.jpg"
    )

    with pytest.raises(
        StorageError,
        match="Invalid image version ID",
    ):
        generate_presigned_view_url(
            object_key,
            bucket_name="heatsafe-test-bucket",
            client=client,
            version_id=version_id,
        )

    client.generate_presigned_url.assert_not_called()