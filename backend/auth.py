class AuthenticationError(Exception):
    """Raised when authenticated identity is missing."""


class AuthorizationError(Exception):
    """Raised when access to a resource is denied."""


def get_authenticated_user(event):
    """Extract trusted identity from API Gateway JWT claims."""

    if not isinstance(event, dict):
        raise AuthenticationError(
            "Authentication is required."
        )

    claims = event

    for key in (
        "requestContext",
        "authorizer",
        "jwt",
        "claims",
    ):
        claims = claims.get(key)

        if not isinstance(claims, dict):
            raise AuthenticationError(
                "Authentication is required."
            )

    user_id = claims.get("sub")

    if (
        not isinstance(user_id, str)
        or not user_id.strip()
        or user_id != user_id.strip()
        or len(user_id) > 128
    ):
        raise AuthenticationError(
            "Authentication is required."
        )

    return user_id



def validate_resource_owner(resource, user_id):
    """Ensure the authenticated user owns the resource."""

    owner_id = resource.get("owner_id")

    if not owner_id or owner_id != user_id:
        raise AuthorizationError(
            "Access to this resource is denied."
        )