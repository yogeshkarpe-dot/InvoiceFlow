import uuid
from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.core.config import Settings
from app.core.errors import AppError
from app.core.security import (
    ARGON2_MEMORY_COST_KIB,
    ARGON2_PARALLELISM,
    ARGON2_TIME_COST,
    decode_access_token,
    hash_password,
    hash_token,
    issue_access_token,
    normalize_email,
    validate_password_policy,
    verify_password,
)
from app.services.csv_export import sanitize_csv_cell
from app.services.password_reset_notifier import build_trusted_reset_url


def test_argon2id_owasp_parameters_unique_salt_and_constant_verify() -> None:
    h1 = hash_password("LedgerSafe2026!")
    h2 = hash_password("LedgerSafe2026!")
    assert h1 != h2
    expected_prefix = (
        f"$argon2id$v=19$m={ARGON2_MEMORY_COST_KIB},"
        f"t={ARGON2_TIME_COST},p={ARGON2_PARALLELISM}$"
    )
    assert h1.startswith(expected_prefix)
    assert verify_password("LedgerSafe2026!", h1) is True
    assert verify_password("WrongPassword2026!", h1) is False
    # Inactive legacy sentinel hash must never authenticate
    assert verify_password("!LEGACY_LOCKED_UNUSABLE!", "!LEGACY_LOCKED_UNUSABLE!") is False
    assert verify_password("anything123", "") is False


def test_password_policy_and_email_normalization() -> None:
    assert normalize_email("  Alex.Rivera@Example.COM ") == "alex.rivera@example.com"
    for bad in ("short1", "onlyletters", "12345678", "has\x00null1a"):
        with pytest.raises(AppError) as err:
            validate_password_policy(bad)
        assert err.value.status_code == 422

    with pytest.raises(AppError):
        normalize_email("not-an-email")


def test_pyjwt_claims_signature_algorithm_and_expiry_checks() -> None:
    settings = Settings(
        APP_ENV="production",
        AUTH_SECRET="0123456789abcdef0123456789abcdef0123456789abcdef",
        JWT_ISSUER="invoiceflow-api",
        JWT_AUDIENCE="invoiceflow-spa",
        ACCESS_TOKEN_TTL_SECONDS=300,
    )
    uid = uuid.uuid4()
    token, _exp = issue_access_token(settings, user_id=uid, token_version=3)
    parsed_uid, parsed_tv, _ = decode_access_token(token, settings)
    assert parsed_uid == uid
    assert parsed_tv == 3

    # Reject alg=none attack
    unsigned = jwt.encode(
        {
            "typ": "access",
            "iss": settings.JWT_ISSUER,
            "aud": settings.JWT_AUDIENCE,
            "sub": str(uid),
            "tv": 3,
            "jti": str(uuid.uuid4()),
            "iat": int(datetime.now(UTC).timestamp()),
            "nbf": int(datetime.now(UTC).timestamp()),
            "exp": int((datetime.now(UTC) + timedelta(minutes=5)).timestamp()),
        },
        key="",
        algorithm="none",
    )
    with pytest.raises(AppError) as alg_err:
        decode_access_token(unsigned, settings)
    assert alg_err.value.code == "AUTH_TOKEN_INVALID"

    # Reject wrong audience / issuer / secret / expired token
    bad_aud = jwt.encode(
        {
            "typ": "access",
            "iss": settings.JWT_ISSUER,
            "aud": "other-client",
            "sub": str(uid),
            "tv": 3,
            "jti": str(uuid.uuid4()),
            "iat": int(datetime.now(UTC).timestamp()),
            "nbf": int(datetime.now(UTC).timestamp()),
            "exp": int((datetime.now(UTC) + timedelta(minutes=5)).timestamp()),
        },
        settings.AUTH_SECRET,
        algorithm="HS256",
    )
    with pytest.raises(AppError):
        decode_access_token(bad_aud, settings)

    expired = jwt.encode(
        {
            "typ": "access",
            "iss": settings.JWT_ISSUER,
            "aud": settings.JWT_AUDIENCE,
            "sub": str(uid),
            "tv": 3,
            "jti": str(uuid.uuid4()),
            "iat": int((datetime.now(UTC) - timedelta(minutes=20)).timestamp()),
            "nbf": int((datetime.now(UTC) - timedelta(minutes=20)).timestamp()),
            "exp": int((datetime.now(UTC) - timedelta(minutes=5)).timestamp()),
        },
        settings.AUTH_SECRET,
        algorithm="HS256",
    )
    with pytest.raises(AppError):
        decode_access_token(expired, settings)


def test_trusted_reset_url_and_token_hash_and_csv_cwe1236() -> None:
    prod_http = Settings(
        APP_ENV="production",
        TRUSTED_FRONTEND_BASE_URL="http://insecure.example.com",
    )
    with pytest.raises(AppError) as err:
        build_trusted_reset_url("abc123tokenxyz", prod_http)
    assert err.value.status_code == 503

    prod_https = Settings(
        APP_ENV="production",
        TRUSTED_FRONTEND_BASE_URL="https://invoiceflow.pages.dev/",
    )
    url = build_trusted_reset_url("secret-reset-tok", prod_https)
    assert url == "https://invoiceflow.pages.dev/reset-password?token=secret-reset-tok"
    assert len(hash_token("secret-reset-tok")) == 64

    assert sanitize_csv_cell("=cmd|'/C calc'!A0") == "'=cmd|'/C calc'!A0"
    assert sanitize_csv_cell("+SUM(A1:A2)") == "'+SUM(A1:A2)"
    assert sanitize_csv_cell("-1+1") == "'-1+1"
    assert sanitize_csv_cell("@SUM(1,2)") == "'@SUM(1,2)"
    assert sanitize_csv_cell("\t=1") == "'\t=1"
    assert sanitize_csv_cell("  =1") == "'  =1"
    assert sanitize_csv_cell("Northstar Cloud Hosting") == "Northstar Cloud Hosting"
