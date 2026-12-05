import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated

from fastapi import Depends, Header, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.enums import AuditActorType
from app.models.user import User
from app.services.demo_extractor import DemoExtractionProvider
from app.services.gemini_extractor import GeminiExtractionProvider
from app.services.password_reset_notifier import (
    PasswordResetNotifier,
    SmtpOrOutboxPasswordResetNotifier,
)

LOCAL_DEV_USER_ID = uuid.UUID("00000000-0000-4000-8000-000000000002")
LOCAL_DEV_USER_EMAIL = "local-dev@localhost.invalid"


@dataclass(frozen=True, slots=True)
class AuthContext:
    authenticated: bool
    mode: str  # "demo" | "user" | "local_dev"
    user_id: uuid.UUID | None
    actor_type: str
    actor_label: str
    user: User | None = None
    expires_at: datetime | None = None

    def require_user_id(self) -> uuid.UUID:
        if self.user_id is None:
            raise AppError(
                status_code=status.HTTP_401_UNAUTHORIZED,
                code="AUTH_REQUIRED",
                message="Authentication is required to access your private workspace.",
            )
        return self.user_id

    def require_user(self) -> User:
        if self.user is None:
            raise AppError(
                status_code=status.HTTP_401_UNAUTHORIZED,
                code="AUTH_REQUIRED",
                message="Authentication is required to access your private workspace.",
            )
        return self.user


def _extract_bearer_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Authorization header must use Bearer token format.",
        )
    return parts[1].strip()


def _resolve_user_from_token(db: Session, token: str, settings: Settings) -> AuthContext:
    user_id, token_version, exp_dt = decode_access_token(token, settings)
    user = db.scalar(select(User).where(User.id == user_id))
    if user is None or not user.is_active or user.token_version != token_version:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Session is no longer valid. Please sign in again.",
        )
    return AuthContext(
        authenticated=True,
        mode="user",
        user_id=user.id,
        actor_type=AuditActorType.USER.value,
        actor_label=user.full_name,
        user=user,
        expires_at=exp_dt,
    )


def _ensure_local_dev_user(db: Session) -> User:
    user = db.scalar(select(User).where(User.id == LOCAL_DEV_USER_ID))
    if user is None:
        user = User(
            id=LOCAL_DEV_USER_ID,
            email=LOCAL_DEV_USER_EMAIL,
            full_name="Local Developer",
            password_hash="!LOCAL_DEV_UNLOGINABLE!",
            is_active=True,
            token_version=1,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


def get_optional_auth(
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
    authorization: Annotated[str | None, Header()] = None,
) -> AuthContext:
    """Resolve optional Bearer JWT session, defaulting to unauthenticated Public Demo Mode."""
    token = _extract_bearer_token(authorization)
    if token is None:
        return AuthContext(
            authenticated=False,
            mode="demo",
            user_id=None,
            actor_type=AuditActorType.DEMO_SEED.value,
            actor_label="Public Demo",
        )
    return _resolve_user_from_token(db, token, settings)


def require_authenticated_user(
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
    authorization: Annotated[str | None, Header()] = None,
) -> AuthContext:
    """Require valid active Bearer JWT user workspace authentication."""
    token = _extract_bearer_token(authorization)
    if token is None:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_REQUIRED",
            message="Authentication is required to access your private workspace.",
        )
    return _resolve_user_from_token(db, token, settings)


def require_live_extraction_access(
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
    authorization: Annotated[str | None, Header()] = None,
) -> AuthContext:
    """Require authenticated user or explicit APP_ENV=development local-dev extraction opt-in."""
    token = _extract_bearer_token(authorization)
    if token is not None:
        return _resolve_user_from_token(db, token, settings)

    if settings.is_local_dev_extraction_allowed:
        dev_user = _ensure_local_dev_user(db)
        return AuthContext(
            authenticated=False,
            mode="local_dev",
            user_id=dev_user.id,
            actor_type=AuditActorType.OPERATOR.value,
            actor_label="Local Developer",
            user=dev_user,
            expires_at=None,
        )

    raise AppError(
        status_code=status.HTTP_401_UNAUTHORIZED,
        code="AUTH_REQUIRED",
        message="Authentication is required for live AI invoice extraction.",
    )


def get_gemini_provider(
    settings: Annotated[Settings, Depends(get_settings)],
) -> GeminiExtractionProvider:
    return GeminiExtractionProvider(settings=settings)


def get_demo_provider() -> DemoExtractionProvider:
    return DemoExtractionProvider()


def get_password_reset_notifier(
    settings: Annotated[Settings, Depends(get_settings)],
) -> PasswordResetNotifier:
    return SmtpOrOutboxPasswordResetNotifier(settings=settings)
