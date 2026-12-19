"""AWS storage services for HeatSafe."""

import os
import re
import json
import hashlib

from decimal import Decimal
from uuid import uuid4
from datetime import datetime, timezone

import boto3
from boto3.dynamodb.types import TypeSerializer
from botocore.exceptions import BotoCoreError, ClientError


AWS_REGION = os.getenv(
    "AWS_REGION",
    "ap-southeast-2",
)

S3_BUCKET_NAME = os.getenv("S3_BUCKET_NAME")
DYNAMODB_TABLE_NAME = os.getenv("DYNAMODB_TABLE_NAME")

UPLOAD_URL_EXPIRY = 300
MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_AUDIT_RECORD_SIZE = 350 * 1024

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}


class StorageError(Exception):
    """Raised when an AWS storage operation fails."""


def get_s3_client():
    """Create an S3 client when needed."""

    return boto3.client(
        "s3",
        region_name=AWS_REGION,
        endpoint_url=f"https://s3.{AWS_REGION}.amazonaws.com",
    )


def get_dynamodb_resource():
    """Create a DynamoDB resource when needed."""

    return boto3.resource(
        "dynamodb",
        region_name=AWS_REGION,
    )

CONTENT_TYPE_EXTENSIONS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def validate_upload_request(file_name, content_type, file_size):
    """Validate requested image upload metadata."""

    if not isinstance(file_name, str) or not file_name.strip():
        raise StorageError("Invalid file name.")

    if len(file_name) > 255:
        raise StorageError("File name is too long.")

    if (
        not isinstance(content_type, str)
        or content_type not in ALLOWED_CONTENT_TYPES
    ):
        raise StorageError("Unsupported content type.")

    if type(file_size) is not int or file_size <= 0:
        raise StorageError("Invalid file size.")

    if file_size > MAX_FILE_SIZE:
        raise StorageError("File exceeds the 5 MiB limit.")


def sanitize_file_name(file_name, content_type):
    """Generate a safe image file name."""

    name = file_name.replace("\\", "/").split("/")[-1]
    name = os.path.splitext(name)[0]

    name = re.sub(r"[^a-zA-Z0-9_-]", "_", name)
    name = name.strip("_-")[:80] or "room_image"

    return name + CONTENT_TYPE_EXTENSIONS[content_type]


def generate_upload_key(file_name, content_type, file_size):
    """Validate metadata and generate a unique S3 key."""

    validate_upload_request(
        file_name,
        content_type,
        file_size,
    )

    upload_id = f"upload_{uuid4().hex}"

    safe_name = sanitize_file_name(
        file_name,
        content_type,
    )

    return {
        "upload_id": upload_id,
        "object_key": f"uploads/{upload_id}/{safe_name}",
    }

def generate_presigned_upload_url(
    file_name,
    content_type,
    file_size,
    bucket_name=None,
    client=None,
    *,
    user_id,
):
    """Generate a temporary presigned S3 upload URL."""

    if user_id is not None:
        upload = generate_owned_upload_key(
            user_id,
            file_name,
            content_type,
        )
    else:
        upload = generate_owned_upload_key(
            user_id,
            file_name,
            content_type,
        )

    bucket = bucket_name or S3_BUCKET_NAME

    if not bucket:
        raise StorageError("S3 bucket is not configured.")

    try:
        if client is None:
            client = get_s3_client()

        upload_url = client.generate_presigned_url(
            ClientMethod="put_object",
            Params={
                "Bucket": bucket,
                "Key": upload["object_key"],
                "ContentType": content_type,
            },
            ExpiresIn=UPLOAD_URL_EXPIRY,
            HttpMethod="PUT",
        )

    except (BotoCoreError, ClientError) as exc:
        raise StorageError(
            "Failed to generate upload URL."
        ) from exc

    return {
        "upload_id": upload["upload_id"],
        "upload_url": upload_url,
        "object_key": upload["object_key"],
        "expires_in": UPLOAD_URL_EXPIRY,
        "upload_method": "PUT",
        "headers": {
            "Content-Type": content_type,
        },
    }

def validate_object_key(object_key):
    """Validate the expected upload key structure."""

    if not isinstance(object_key, str):
        raise StorageError("Invalid object key.")

    pattern = (
        r"uploads/upload_[a-f0-9]{32}/"
        r"[a-zA-Z0-9_-]{1,80}\.(jpg|png|webp)"
    )

    if not re.fullmatch(pattern, object_key):
        raise StorageError("Invalid object key.")


def retrieve_uploaded_image(
    object_key,
    bucket_name=None,
    client=None,
):
    """Retrieve an uploaded image with size validation."""

    validate_object_key(object_key)

    bucket = bucket_name or S3_BUCKET_NAME

    if not bucket:
        raise StorageError("S3 bucket is not configured.")

    try:
        if client is None:
            client = get_s3_client()

        response = client.get_object(
            Bucket=bucket,
            Key=object_key,
        )

        body = response["Body"]

        try:
            file_size = response.get("ContentLength", 0)
            content_type = response.get("ContentType")
            version_id = response.get("VersionId")

            if (
                not isinstance(version_id, str)
                or not version_id.strip()
                or version_id == "null"
            ):
                raise StorageError(
                    "Uploaded image version is unavailable."
                )

            if not 0 < file_size <= MAX_FILE_SIZE:
                raise StorageError("Invalid uploaded file size.")

            if content_type not in ALLOWED_CONTENT_TYPES:
                raise StorageError("Invalid uploaded content type.")

            image_bytes = body.read(MAX_FILE_SIZE + 1)

            if (
                len(image_bytes) != file_size
                or len(image_bytes) > MAX_FILE_SIZE
            ):
                raise StorageError("Invalid image data size.")

        finally:
            body.close()

        return {
            "object_key": object_key,
            "content_type": content_type,
            "file_size": file_size,
            "bytes": image_bytes,
            "version_id": version_id,
        }

    except (BotoCoreError, ClientError, OSError) as exc:
        raise StorageError(
            "Failed to retrieve uploaded image."
        ) from exc

def to_dynamodb(value):
    """Convert Python values into DynamoDB-compatible values."""

    if isinstance(value, float):
        return Decimal(str(value))

    if isinstance(value, dict):
        return {
            key: to_dynamodb(item)
            for key, item in value.items()
        }

    if isinstance(value, list):
        return [
            to_dynamodb(item)
            for item in value
        ]

    return value


def from_dynamodb(value):
    """Convert DynamoDB values into JSON-compatible values."""

    if isinstance(value, Decimal):
        if value == value.to_integral_value():
            return int(value)

        return float(value)

    if isinstance(value, dict):
        return {
            key: from_dynamodb(item)
            for key, item in value.items()
        }

    if isinstance(value, list):
        return [
            from_dynamodb(item)
            for item in value
        ]

    return value

def get_audit_table(table_name=None, resource=None):
    """Get the DynamoDB audit table."""

    name = table_name or DYNAMODB_TABLE_NAME

    if not name:
        raise StorageError(
            "DynamoDB table is not configured."
        )

    if resource is None:
        resource = get_dynamodb_resource()

    return resource.Table(name)


def save_audit(audit, table=None):
    """Save a new audit without overwriting existing records."""

    if not isinstance(audit, dict):
        raise StorageError("Invalid audit data.")

    audit_id = audit.get("audit_id")

    if not isinstance(audit_id, str) or not audit_id.strip():
        raise StorageError("Invalid audit ID.")

    record = dict(audit)

    record.setdefault(
        "created_at",
        datetime.now(timezone.utc).isoformat(),
    )

    record["updated_at"] = datetime.now(
        timezone.utc
    ).isoformat()

    record["version"] = 1

    validate_record_size(record)

    try:
        if table is None:
            table = get_audit_table()

        table.put_item(
            Item=to_dynamodb(record),
            ConditionExpression="attribute_not_exists(audit_id)",
        )

    except (BotoCoreError, ClientError) as exc:
        raise StorageError(
            "Failed to save audit."
        ) from exc

    return from_dynamodb(record)

class AuditNotFoundError(StorageError):
    """Raised when an audit record does not exist."""


def get_audit(audit_id, table=None):
    """Retrieve an existing audit from DynamoDB."""

    if not isinstance(audit_id, str) or not audit_id.strip():
        raise StorageError("Invalid audit ID.")

    try:
        if table is None:
            table = get_audit_table()

        response = table.get_item(
            Key={
                "audit_id": audit_id,
            },
            ConsistentRead=True,
        )

    except (BotoCoreError, ClientError) as exc:
        raise StorageError(
            "Failed to retrieve audit."
        ) from exc

    record = response.get("Item")

    if record is None:
        raise AuditNotFoundError("Audit not found.")

    return from_dynamodb(record)

class AuditConflictError(StorageError):
    """Raised when an audit has been modified concurrently."""


def update_audit(audit, expected_version, table=None):
    """Update an audit using optimistic concurrency control."""

    if not isinstance(audit, dict):
        raise StorageError("Invalid audit data.")

    audit_id = audit.get("audit_id")

    if not isinstance(audit_id, str) or not audit_id.strip():
        raise StorageError("Invalid audit ID.")

    if type(expected_version) is not int or expected_version < 1:
        raise StorageError("Invalid audit version.")

    record = dict(audit)

    record["version"] = expected_version + 1

    record["updated_at"] = datetime.now(
        timezone.utc
    ).isoformat()

    validate_record_size(record)

    try:
        if table is None:
            table = get_audit_table()

        table.put_item(
            Item=to_dynamodb(record),
            ConditionExpression=(
                "attribute_exists(audit_id) "
                "AND #v = :expected"
            ),
            ExpressionAttributeNames={
                "#v": "version",
            },
            ExpressionAttributeValues={
                ":expected": expected_version,
            },
        )

    except ClientError as exc:
        if exc.response["Error"]["Code"] == (
            "ConditionalCheckFailedException"
        ):
            raise AuditConflictError(
                "Audit changed. Retrieve the latest version."
            ) from exc

        raise StorageError(
            "Failed to update audit."
        ) from exc

    except BotoCoreError as exc:
        raise StorageError(
            "Failed to update audit."
        ) from exc

    return from_dynamodb(record)



def generate_presigned_view_url(
    object_key,
    bucket_name=None,
    client=None,
    *,
    version_id,
):
    """Generate a viewing URL for a specific image version."""

    validate_object_key(object_key)

    if (
        not isinstance(version_id, str)
        or not version_id.strip()
        or version_id == "null"
    ):
        raise StorageError("Invalid image version ID.")

    bucket = bucket_name or S3_BUCKET_NAME

    if not bucket:
        raise StorageError("S3 bucket is not configured.")

    try:
        if client is None:
            client = get_s3_client()

        view_url = client.generate_presigned_url(
            ClientMethod="get_object",
            Params={
                "Bucket": bucket,
                "Key": object_key,
                "VersionId": version_id,
            },
            ExpiresIn=UPLOAD_URL_EXPIRY,
            HttpMethod="GET",
        )

    except (BotoCoreError, ClientError) as exc:
        raise StorageError(
            "Failed to generate image viewing URL."
        ) from exc

    return {
        "view_url": view_url,
        "expires_in": UPLOAD_URL_EXPIRY,
    }

def get_owner_upload_prefix(user_id):
    """Generate a deterministic upload prefix for a user."""

    if (
        not isinstance(user_id, str)
        or not user_id.strip()
        or len(user_id) > 128
    ):
        raise StorageError("Invalid user identity.")

    owner_hash = hashlib.sha256(
        user_id.encode("utf-8")
    ).hexdigest()

    return f"uploads/user_{owner_hash}/"


def generate_owned_upload_key(
    user_id,
    file_name,
    content_type,
):
    """Generate a user-scoped image upload key."""

    prefix = get_owner_upload_prefix(user_id)

    upload_id = f"upload_{uuid4().hex}"

    safe_name = sanitize_file_name(
        file_name,
        content_type,
    )

    return {
        "upload_id": upload_id,
        "object_key": (
            f"{prefix}{upload_id}/{safe_name}"
        ),
    }


def validate_upload_owner(object_key, user_id):
    """Verify that an upload belongs to the authenticated user."""

    from backend.auth import AuthorizationError

    prefix = get_owner_upload_prefix(user_id)

    if (
        not isinstance(object_key, str)
        or not object_key.startswith(prefix)
    ):
        raise AuthorizationError(
            "Access to this image is denied."
        )

def validate_object_key(object_key):
    """Validate legacy and user-scoped upload key structures."""

    if not isinstance(object_key, str):
        raise StorageError("Invalid object key.")

    pattern = (
        r"uploads/"
        r"(?:user_[a-f0-9]{64}/)?"
        r"upload_[a-f0-9]{32}/"
        r"[a-zA-Z0-9_-]{1,80}\.(jpg|png|webp)"
    )

    if not re.fullmatch(pattern, object_key):
        raise StorageError("Invalid object key.")

def save_reassessment_atomic(
    original_audit,
    new_audit,
    reassessment,
    table=None,
):
    """Atomically save a new audit and update its original audit."""

    if not all(
        isinstance(item, dict)
        for item in (
            original_audit,
            new_audit,
            reassessment,
        )
    ):
        raise StorageError("Invalid reassessment data.")

    original_id = original_audit.get("audit_id")
    new_id = new_audit.get("audit_id")
    reassessment_id = reassessment.get("reassessment_id")
    expected_version = original_audit.get("version")
    owner_id = original_audit.get("owner_id")

    if not all(
        isinstance(value, str) and value.strip()
        for value in (
            original_id,
            new_id,
            reassessment_id,
            owner_id,
        )
    ):
        raise StorageError("Invalid reassessment identifiers.")

    if original_id == new_id:
        raise StorageError("Audit IDs must be different.")

    if (
        type(expected_version) is not int
        or expected_version < 1
    ):
        raise StorageError("Invalid original audit version.")

    if (
        reassessment.get("original_audit_id") != original_id
        or reassessment.get("new_audit_id") != new_id
        or new_audit.get("original_audit_id") != original_id
        or new_audit.get("reassessment_id") != reassessment_id
    ):
        raise StorageError("Reassessment audit ID mismatch.")

    if new_audit.get("owner_id") != owner_id:
        raise StorageError("Reassessment ownership mismatch.")

    history = list(
        original_audit.get("reassessment_history", [])
    )

    if any(
        item["reassessment_id"] == reassessment_id
        for item in history
    ):
        raise StorageError("Reassessment already exists.")

    now = datetime.now(timezone.utc).isoformat()

    # Store compact history metadata instead of duplicating
    # the entire reassessment response.
    history_entry = {
        "reassessment_id": reassessment_id,
        "new_audit_id": new_id,
        "created_at": reassessment.get("created_at", now),
        "comparison": {
            "changes": {
                "risk_trend": reassessment[
                    "comparison"
                ]["changes"]["risk_trend"],
            },
        },
    }

    history.append(history_entry)

    # Keep the latest 50 history entries.
    history = history[-50:]

    new_record = {
        **new_audit,
        "created_at": new_audit.get("created_at", now),
        "updated_at": now,
        "version": 1,
        "reassessment_result": reassessment,
    }

    projected_original = {
        **original_audit,
        "reassessment_history": history,
        "latest_reassessment_id": reassessment_id,
        "updated_at": now,
        "version": expected_version + 1,
    }

    validate_record_size(new_record)
    validate_record_size(projected_original)

    if table is None:
        table = get_audit_table()

    serializer = TypeSerializer()

    def serialize(value):
        return serializer.serialize(to_dynamodb(value))

    serialized_record = {
        key: serialize(value)
        for key, value in new_record.items()
    }

    try:
        boto3.client(
            "dynamodb",
            region_name=AWS_REGION,
        ).transact_write_items(
            TransactItems=[
                {
                    "Put": {
                        "TableName": table.name,
                        "Item": serialized_record,
                        "ConditionExpression": (
                            "attribute_not_exists(audit_id)"
                        ),
                    },
                },
                {
                    "Update": {
                        "TableName": table.name,
                        "Key": {
                            "audit_id": serialize(original_id),
                        },
                        "UpdateExpression": (
                            "SET reassessment_history = :history, "
                            "latest_reassessment_id = :latest, "
                            "updated_at = :updated, "
                            "#v = :next_version"
                        ),
                        "ConditionExpression": (
                            "attribute_exists(audit_id) "
                            "AND #v = :expected "
                            "AND owner_id = :owner"
                        ),
                        "ExpressionAttributeNames": {
                            "#v": "version",
                        },
                        "ExpressionAttributeValues": {
                            ":history": serialize(history),
                            ":latest": serialize(reassessment_id),
                            ":updated": serialize(now),
                            ":next_version": serialize(
                                expected_version + 1
                            ),
                            ":expected": serialize(
                                expected_version
                            ),
                            ":owner": serialize(owner_id),
                        },
                    },
                },
            ],
        )

    except ClientError as exc:
        error_code = exc.response.get(
            "Error", {}
        ).get("Code")

        reasons = exc.response.get(
            "CancellationReasons", []
        )

        if (
            error_code == "TransactionConflictException"
            or (
                error_code == "TransactionCanceledException"
                and any(
                    reason.get("Code") in {
                        "ConditionalCheckFailed",
                        "TransactionConflict",
                    }
                    for reason in reasons
                )
            )
        ):
            raise AuditConflictError(
                "Audit changed during reassessment. "
                "Please retry."
            ) from exc

        raise StorageError(
            "Unable to save reassessment transaction."
        ) from exc

    except BotoCoreError as exc:
        raise StorageError(
            "Unable to save reassessment transaction."
        ) from exc

    return new_record

def validate_record_size(record):
    """Reject audit records exceeding the application size limit."""

    if not isinstance(record, dict):
        raise StorageError("Invalid audit record.")

    try:
        serialized = json.dumps(
            from_dynamodb(record),
            ensure_ascii=False,
            allow_nan=False,
            separators=(",", ":"),
        )

        size_bytes = len(serialized.encode("utf-8"))

    except (TypeError, ValueError, OverflowError, RecursionError) as exc:
        raise StorageError(
            "Unable to serialize audit record."
        ) from exc

    if size_bytes > MAX_AUDIT_RECORD_SIZE:
        raise StorageError(
            "Audit record exceeds the maximum storage size."
        )

    return size_bytes