from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, Header, status

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.security import verify_operator_token
from app.services.demo_extractor import DemoExtractionProvider
from app.services.gemini_extractor import GeminiExtractionProvider


@dataclass(frozen=True, slots=True)
class AuthContext:
    authenticated: bool
    mode: str
    actor_label: str
    expires_at: datetime | None = None


def _extract_bearer_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Authorization header must use Bearer token format.",
        )
    return parts[1].strip()


def get_optional_auth(
    settings: Annotated[Settings, Depends(get_settings)],
    authorization: Annotated[str | None, Header()] = None,
) -> AuthContext:
    """Resolve optional Operator Bearer session, defaulting to Public Demo Mode."""
    token = _extract_bearer_token(authorization)
    if token is None:
        return AuthContext(authenticated=False, mode="demo", actor_label="Public Demo")

    payload = verify_operator_token(token, settings)
    exp_ts = payload["exp"]
    return AuthContext(
        authenticated=True,
        mode="operator",
        actor_label="Operator",
        expires_at=datetime.fromtimestamp(exp_ts, tz=UTC),
    )


def require_live_extraction_access(
    settings: Annotated[Settings, Depends(get_settings)],
    authorization: Annotated[str | None, Header()] = None,
) -> AuthContext:
    """Block unrestricted public Gemini access; allow only Operator Mode or explicit local dev."""
    token = _extract_bearer_token(authorization)
    if token is not None:
        payload = verify_operator_token(token, settings)
        return AuthContext(
            authenticated=True,
            mode="operator",
            actor_label="Operator",
            expires_at=datetime.fromtimestamp(payload["exp"], tz=UTC),
        )

    if settings.is_local_dev_extraction_allowed:
        return AuthContext(
            authenticated=False,
            mode="local_dev",
            actor_label="Local Developer",
            expires_at=None,
        )

    raise AppError(
        status_code=status.HTTP_401_UNAUTHORIZED,
        code="UNAUTHORIZED",
        message="Operator authentication is required for live AI invoice extraction.",
    )


def require_operator_access(
    settings: Annotated[Settings, Depends(get_settings)],
    authorization: Annotated[str | None, Header()] = None,
) -> AuthContext:
    """Require valid Operator Bearer authentication for mutating workflow operations."""
    token = _extract_bearer_token(authorization)
    if token is None:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Operator authentication is required.",
        )

    payload = verify_operator_token(token, settings)
    return AuthContext(
        authenticated=True,
        mode="operator",
        actor_label="Operator",
        expires_at=datetime.fromtimestamp(payload["exp"], tz=UTC),
    )


def get_gemini_provider(
    settings: Annotated[Settings, Depends(get_settings)],
) -> GeminiExtractionProvider:
    return GeminiExtractionProvider(settings=settings)


def get_demo_provider() -> DemoExtractionProvider:
    return DemoExtractionProvider()
