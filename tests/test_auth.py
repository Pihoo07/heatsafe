import pytest

from backend.auth import (
    AuthenticationError,
    AuthorizationError,
    get_authenticated_user,
    validate_resource_owner,
)


def sample_authenticated_event(user_id="user_001"):
    return {
        "requestContext": {
            "authorizer": {
                "jwt": {
                    "claims": {
                        "sub": user_id,
                    }
                }
            }
        }
    }


def test_authenticated_user_extraction():
    event = sample_authenticated_event()

    assert get_authenticated_user(event) == "user_001"


def test_missing_authentication():
    with pytest.raises(AuthenticationError):
        get_authenticated_user({})


def test_invalid_authenticated_identity():
    for user_id in [None, "", " ", 123, "x" * 129]:
        event = sample_authenticated_event(user_id)

        with pytest.raises(AuthenticationError):
            get_authenticated_user(event)


def test_request_body_identity_not_trusted():
    event = {
        "body": '{"owner_id": "user_001"}'
    }

    with pytest.raises(AuthenticationError):
        get_authenticated_user(event)


def test_valid_resource_owner():
    resource = {"owner_id": "user_001"}

    validate_resource_owner(resource, "user_001")


def test_cross_user_access_denied():
    resource = {"owner_id": "user_001"}

    with pytest.raises(AuthorizationError):
        validate_resource_owner(resource, "user_002")


def test_missing_resource_owner():
    with pytest.raises(AuthorizationError):
        validate_resource_owner({}, "user_001")

import json
from unittest.mock import patch

from backend.app import lambda_handler


def make_upload_event(user_id=None):
    event = {
        "rawPath": "/upload-url",
        "requestContext": {
            "http": {
                "method": "POST",
            }
        },
        "body": json.dumps({
            "file_name": "room.jpg",
            "content_type": "image/jpeg",
            "file_size": 1024,
        }),
    }

    if user_id is not None:
        event["requestContext"]["authorizer"] = {
            "jwt": {
                "claims": {
                    "sub": user_id,
                }
            }
        }

    return event


def test_upload_endpoint_requires_authentication():
    event = make_upload_event()

    with patch(
        "backend.app.generate_presigned_upload_url"
    ) as mock_upload:

        response = lambda_handler(event, None)

        assert response["statusCode"] == 401

        body = json.loads(response["body"])

        assert body["error_code"] == "UNAUTHORIZED"

        mock_upload.assert_not_called()


def test_authenticated_upload_endpoint():
    event = make_upload_event("user_001")

    with patch(
        "backend.app.generate_presigned_upload_url"
    ) as mock_upload:

        mock_upload.return_value = {
            "upload_id": "upload_test",
            "upload_url": "https://example.com/upload",
            "object_key": "uploads/test/room.jpg",
            "expires_in": 300,
            "upload_method": "PUT",
            "headers": {
                "Content-Type": "image/jpeg",
            },
        }

        response = lambda_handler(event, None)

        assert response["statusCode"] == 200

        assert (
            mock_upload.call_args.kwargs["user_id"]
            == "user_001"
        )


def test_upload_endpoint_ignores_body_identity():
    event = make_upload_event("user_001")

    body = json.loads(event["body"])
    body["user_id"] = "user_002"
    event["body"] = json.dumps(body)

    with patch(
        "backend.app.generate_presigned_upload_url"
    ) as mock_upload:

        mock_upload.return_value = {
            "upload_id": "upload_test",
        }

        response = lambda_handler(event, None)

        assert response["statusCode"] == 200

        assert (
            mock_upload.call_args.kwargs["user_id"]
            == "user_001"
        )

@pytest.mark.parametrize("event", [
    None,
    [],
    {"requestContext": None},
    {"requestContext": []},
    {"requestContext": {"authorizer": None}},
    {"requestContext": {"authorizer": {"jwt": None}}},
    {"requestContext": {
        "authorizer": {"jwt": {"claims": []}}
    }},
])
def test_malformed_authentication_context(event):
    with pytest.raises(AuthenticationError):
        get_authenticated_user(event)


def test_identity_with_surrounding_whitespace():
    event = sample_authenticated_event(" user_001 ")

    with pytest.raises(AuthenticationError):
        get_authenticated_user(event)