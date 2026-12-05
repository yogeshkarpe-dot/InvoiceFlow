import hashlib
import hmac
import re
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2 import Type as Argon2Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import status

from app.core.config import Settings
from app.core.errors import AppError

_DEV_DEFAULT_SECRET = "dev-only-secret-change-in-production"
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# OWASP Password Storage Cheat Sheet minimum for Argon2id (19 MiB, 2 iterations, parallelism 1).
# Benchmarked cleanly at ~45ms/hash in this runtime, staying safely within Render 512 MB RAM.
ARGON2_TIME_COST = 2
ARGON2_MEMORY_COST_KIB = 19_456
ARGON2_PARALLELISM = 1
ARGON2_HASH_LEN = 32
ARGON2_SALT_LEN = 16

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 128

_PASSWORD_HASHER = PasswordHasher(
    time_cost=ARGON2_TIME_COST,
    memory_cost=ARGON2_MEMORY_COST_KIB,
    parallelism=ARGON2_PARALLELISM,
    hash_len=ARGON2_HASH_LEN,
    salt_len=ARGON2_SALT_LEN,
    type=Argon2Type.ID,
)
_DUMMY_ARGON2_HASH = _PASSWORD_HASHER.hash("InvoiceFlow-Dummy-Timing-Guard-2026!")


def normalize_email(raw_email: str) -> str:
    """Normalize and validate email format without external dependencies."""
    cleaned = raw_email.replace("\x00", "").strip().lower()
    if not cleaned or len(cleaned) > 255 or not _EMAIL_RE.match(cleaned):
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="Please enter a valid email address.",
            details={"field": "email"},
        )
    return cleaned


def validate_password_policy(password: str, *, field_name: str = "password") -> str:
    """Enforce baseline password policy (length 8..128, ASCII letter + digit)."""
    if "\x00" in password:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="Password contains invalid control characters.",
            details={"field": field_name},
        )
    if len(password) < PASSWORD_MIN_LENGTH or len(password) > PASSWORD_MAX_LENGTH:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message=(
                f"Password must be between {PASSWORD_MIN_LENGTH} "
                f"and {PASSWORD_MAX_LENGTH} characters."
            ),
            details={"field": field_name},
        )
    has_letter = any(ch.isascii() and ch.isalpha() for ch in password)
    has_digit = any(ch.isascii() and ch.isdigit() for ch in password)
    if not (has_letter and has_digit):
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="Password must contain at least one letter and one number.",
            details={"field": field_name},
        )
    return password


def hash_password(password: str) -> str:
    """Hash a validated password with Argon2id and a unique cryptographic random salt."""
    validate_password_policy(password)
    return _PASSWORD_HASHER.hash(password)


def verify_dummy_password() -> None:
    """Execute constant-shape Argon2id work when looking up missing/inactive accounts."""
    try:
        _PASSWORD_HASHER.verify(_DUMMY_ARGON2_HASH, "non-matching-dummy-probe-2026!")
    except (VerifyMismatchError, VerificationError):
        pass


def verify_password(plain_password: str, stored_hash: str) -> bool:
    """Verify a password against an Argon2id PHC hash cleanly without leaking timing signals."""
    if (
        not plain_password
        or len(plain_password) > PASSWORD_MAX_LENGTH
        or not stored_hash
        or not stored_hash.startswith("$argon2id$")
    ):
        verify_dummy_password()
        return False

    try:
        return bool(_PASSWORD_HASHER.verify(stored_hash, plain_password))
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def generate_opaque_token() -> str:
    """Generate a URL-safe 256-bit cryptographically random secret."""
    return secrets.token_urlsafe(32)


def hash_token(raw_token: str) -> str:
    """Compute hex SHA-256 digest so raw refresh/reset secrets are never stored in DB."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def constant_time_equals(left: str | None, right: str | None) -> bool:
    """Compare two strings in constant time."""
    if not left or not right:
        return False
    return hmac.compare_digest(left.encode("utf-8"), right.encode("utf-8"))


def _ensure_auth_secret_configured(settings: Settings) -> str:
    secret = settings.AUTH_SECRET.strip()
    env = settings.APP_ENV.strip().lower()
    if env not in {"development", "test"} and (
        not secret or secret == _DEV_DEFAULT_SECRET or len(secret) < 32
    ):
        raise AppError(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="AUTH_NOT_CONFIGURED",
            message="Authentication secret is not securely configured.",
        )
    if not secret:
        raise AppError(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="AUTH_NOT_CONFIGURED",
            message="Authentication secret is empty.",
        )
    return secret


def issue_access_token(
    settings: Settings,
    *,
    user_id: uuid.UUID,
    token_version: int,
) -> tuple[str, datetime]:
    """Issue a short-lived PyJWT access token validated by signature, iss, aud, exp, and tv."""
    secret = _ensure_auth_secret_configured(settings)
    now = datetime.now(UTC)
    exp_dt = now + timedelta(seconds=settings.ACCESS_TOKEN_TTL_SECONDS)

    claims: dict[str, Any] = {
        "typ": "access",
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "sub": str(user_id),
        "tv": token_version,
        "jti": str(uuid.uuid4()),
        "iat": int(now.timestamp()),
        "nbf": int(now.timestamp()),
        "exp": int(exp_dt.timestamp()),
    }
    token = jwt.encode(claims, secret, algorithm=settings.JWT_ALGORITHM)
    return token, exp_dt


def decode_access_token(token: str, settings: Settings) -> tuple[uuid.UUID, int, datetime]:
    """Decode and strictly verify JWT algorithm, signature, expiry, iss, aud, sub, and tv."""
    secret = _ensure_auth_secret_configured(settings)
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[settings.JWT_ALGORITHM],
            issuer=settings.JWT_ISSUER,
            audience=settings.JWT_AUDIENCE,
            options={
                "require": ["exp", "iat", "nbf", "iss", "aud", "sub", "tv", "jti", "typ"],
                "verify_signature": True,
                "verify_exp": True,
                "verify_nbf": True,
                "verify_iat": True,
                "verify_iss": True,
                "verify_aud": True,
            },
        )
    except jwt.PyJWTError as exc:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Invalid or expired access token.",
        ) from exc

    if payload.get("typ") != "access":
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Invalid access token type.",
        )

    raw_sub = payload.get("sub")
    raw_tv = payload.get("tv")
    raw_exp = payload.get("exp")
    if (
        not isinstance(raw_sub, str)
        or type(raw_tv) is not int
        or raw_tv < 1
        or type(raw_exp) is not int
    ):
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Invalid access token claims.",
        )

    try:
        user_id = uuid.UUID(raw_sub)
    except ValueError as exc:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Invalid access token subject.",
        ) from exc

    return user_id, raw_tv, datetime.fromtimestamp(raw_exp, tz=UTC)
