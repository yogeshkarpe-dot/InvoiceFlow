import base64
import hashlib
import hmac
import json
import time
from datetime import UTC, datetime
from typing import Any

from fastapi import status

from app.core.config import Settings
from app.core.errors import AppError

_DEV_DEFAULT_PASSCODE = "change-me-in-production"
_DEV_DEFAULT_SECRET = "dev-only-secret-change-in-production"


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def verify_passcode(submitted: str, settings: Settings) -> bool:
    """Verify operator passcode in constant time, rejecting insecure defaults in production."""
    if not submitted or not settings.OPERATOR_PASSCODE:
        return False
    if (
        settings.APP_ENV.strip().lower() != "development"
        and settings.OPERATOR_PASSCODE == _DEV_DEFAULT_PASSCODE
    ):
        return False
    return hmac.compare_digest(
        submitted.encode("utf-8"),
        settings.OPERATOR_PASSCODE.encode("utf-8"),
    )


def issue_operator_token(settings: Settings) -> tuple[str, datetime]:
    """Issue an HMAC-SHA256 signed bearer token for Operator Mode."""
    if (
        settings.APP_ENV.strip().lower() != "development"
        and settings.AUTH_SECRET == _DEV_DEFAULT_SECRET
    ):
        raise AppError(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="AUTH_NOT_CONFIGURED",
            message="Operator authentication secret is not configured.",
        )

    now = int(time.time())
    exp = now + settings.OPERATOR_TOKEN_TTL_SECONDS
    payload = {"sub": "operator", "iat": now, "exp": exp}
    payload_b64 = _b64url_encode(
        json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    )
    sig = hmac.new(
        settings.AUTH_SECRET.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()
    token = f"{payload_b64}.{_b64url_encode(sig)}"
    return token, datetime.fromtimestamp(exp, tz=UTC)


def verify_operator_token(token: str, settings: Settings) -> dict[str, Any]:
    """Validate HMAC-SHA256 signature and expiration of an Operator Bearer token."""
    try:
        payload_b64, sig_b64 = token.split(".", 1)
    except ValueError as exc:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Invalid operator token format.",
        ) from exc

    expected_sig = hmac.new(
        settings.AUTH_SECRET.encode("utf-8"),
        payload_b64.encode("ascii"),
        hashlib.sha256,
    ).digest()

    try:
        provided_sig = _b64url_decode(sig_b64)
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except (ValueError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Invalid operator token.",
        ) from exc

    if not hmac.compare_digest(provided_sig, expected_sig):
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Invalid operator token signature.",
        )

    exp = payload.get("exp")
    sub = payload.get("sub")
    if sub != "operator" or not isinstance(exp, int) or exp <= int(time.time()):
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Operator session expired or invalid.",
        )

    return payload
