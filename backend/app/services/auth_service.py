import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi import status
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.core.security import (
    generate_opaque_token,
    hash_password,
    hash_token,
    issue_access_token,
    normalize_email,
    validate_password_policy,
    verify_dummy_password,
    verify_password,
)
from app.models.enums import AuditActorType, utc_now
from app.models.user import PasswordResetToken, RefreshToken, User
from app.services.audit_service import record_audit_event
from app.services.password_reset_notifier import (
    PasswordResetMessage,
    PasswordResetNotifier,
    build_trusted_reset_url,
)


@dataclass(frozen=True, slots=True)
class AuthSessionBundle:
    user: User
    access_token: str
    access_expires_at: datetime
    refresh_token: str
    csrf_token: str


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


def _mint_session_bundle(
    db: Session,
    *,
    settings: Settings,
    user: User,
    family_id: uuid.UUID | None = None,
) -> tuple[AuthSessionBundle, RefreshToken]:
    raw_refresh = generate_opaque_token()
    refresh_row = RefreshToken(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hash_token(raw_refresh),
        family_id=family_id or uuid.uuid4(),
        expires_at=utc_now() + timedelta(seconds=settings.REFRESH_TOKEN_TTL_SECONDS),
    )
    db.add(refresh_row)
    db.flush()
    access_token, access_exp = issue_access_token(
        settings,
        user_id=user.id,
        token_version=user.token_version,
    )
    bundle = AuthSessionBundle(
        user=user,
        access_token=access_token,
        access_expires_at=access_exp,
        refresh_token=raw_refresh,
        csrf_token=generate_opaque_token(),
    )
    return bundle, refresh_row


def register_user_account(
    db: Session,
    *,
    settings: Settings,
    full_name: str,
    email: str,
    password: str,
) -> AuthSessionBundle:
    """Register an independent user workspace with Argon2id hashing and rotating token family."""
    norm_email = normalize_email(email)
    cleaned_name = " ".join(full_name.replace("\x00", "").split())
    if len(cleaned_name) < 2 or len(cleaned_name) > 120:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="full_name must contain between 2 and 120 characters.",
        )

    existing = db.scalar(select(User).where(User.email == norm_email))
    if existing is not None:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="EMAIL_ALREADY_REGISTERED",
            message="An account with this email address is already registered.",
        )

    pw_hash = hash_password(password)
    now = utc_now()
    user = User(
        id=uuid.uuid4(),
        email=norm_email,
        full_name=cleaned_name,
        password_hash=pw_hash,
        is_active=True,
        token_version=1,
        password_updated_at=now,
        last_login_at=now,
    )
    db.add(user)

    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="EMAIL_ALREADY_REGISTERED",
            message="An account with this email address is already registered.",
        ) from exc

    bundle, _ = _mint_session_bundle(db, settings=settings, user=user)
    record_audit_event(
        db,
        is_demo=False,
        user_id=user.id,
        invoice_id=None,
        event_type="auth.registered",
        actor_type=AuditActorType.USER,
        actor_label=user.full_name,
        summary=f"Registered private workspace account ({user.email}).",
        metadata_json={"email": user.email},
    )
    db.commit()
    db.refresh(user)
    return bundle


def authenticate_user_login(
    db: Session,
    *,
    settings: Settings,
    email: str,
    password: str,
) -> AuthSessionBundle:
    """Authenticate an active user with constant-shape timing defense."""
    norm_email = normalize_email(email)
    user = db.scalar(select(User).where(User.email == norm_email))

    if user is None or not user.is_active:
        verify_dummy_password()
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message="Invalid email or password.",
        )

    if not verify_password(password, user.password_hash):
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message="Invalid email or password.",
        )

    now = utc_now()
    user.last_login_at = now
    user.updated_at = now
    bundle, _ = _mint_session_bundle(db, settings=settings, user=user)
    db.commit()
    db.refresh(user)
    return bundle


def rotate_refresh_session(
    db: Session,
    *,
    settings: Settings,
    raw_refresh_token: str | None,
) -> AuthSessionBundle:
    """Atomically rotate single-use refresh token, revoking full token family on replay."""
    if not raw_refresh_token or not raw_refresh_token.strip():
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Refresh cookie missing.",
        )

    token_digest = hash_token(raw_refresh_token.strip())
    token_row = db.scalar(
        select(RefreshToken)
        .where(RefreshToken.token_hash == token_digest)
        .with_for_update()
    )
    if token_row is None:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Invalid refresh token.",
        )

    now = utc_now()
    if token_row.revoked_at is not None:
        # Replay detected: durably revoke the entire token family before raising 401.
        db.execute(
            update(RefreshToken)
            .where(RefreshToken.family_id == token_row.family_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        db.commit()
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_REFRESH_REUSE_DETECTED",
            message="Refresh token reuse detected. Session family has been revoked.",
        )

    user = db.scalar(select(User).where(User.id == token_row.user_id).with_for_update())
    if _as_utc(token_row.expires_at) <= now or user is None or not user.is_active:
        token_row.revoked_at = now
        db.commit()
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Refresh session expired or account inactive.",
        )

    bundle, next_row = _mint_session_bundle(
        db,
        settings=settings,
        user=user,
        family_id=token_row.family_id,
    )
    token_row.revoked_at = now
    token_row.replaced_by_id = next_row.id
    db.commit()
    db.refresh(user)
    return bundle


def logout_user_session(
    db: Session,
    *,
    raw_refresh_token: str | None,
    authenticated_user_id: uuid.UUID | None,
    revoke_all: bool = False,
) -> None:
    """Revoke current refresh token (or all active tokens & bump token_version when revoke_all)."""
    now = utc_now()
    target_user_id: uuid.UUID | None = authenticated_user_id

    if raw_refresh_token and raw_refresh_token.strip():
        digest = hash_token(raw_refresh_token.strip())
        token_row = db.scalar(
            select(RefreshToken).where(RefreshToken.token_hash == digest).with_for_update()
        )
        if token_row is not None:
            if authenticated_user_id is None or token_row.user_id == authenticated_user_id:
                target_user_id = token_row.user_id
                if token_row.revoked_at is None:
                    token_row.revoked_at = now

    if revoke_all and target_user_id is not None:
        user = db.scalar(select(User).where(User.id == target_user_id).with_for_update())
        if user is not None:
            user.token_version += 1
            user.updated_at = now
            db.execute(
                update(RefreshToken)
                .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
                .values(revoked_at=now)
            )
            record_audit_event(
                db,
                is_demo=False,
                user_id=user.id,
                invoice_id=None,
                event_type="auth.logout_all",
                actor_type=AuditActorType.USER,
                actor_label=user.full_name,
                summary="Revoked all active workspace sessions.",
                metadata_json={},
            )

    db.commit()


def update_user_profile(
    db: Session,
    *,
    user_id: uuid.UUID,
    full_name: str,
) -> User:
    """Update display name on active user account and log account-level audit event."""
    cleaned = " ".join(full_name.replace("\x00", "").split())
    if len(cleaned) < 2 or len(cleaned) > 120:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="full_name must contain between 2 and 120 characters.",
        )

    user = db.scalar(select(User).where(User.id == user_id).with_for_update())
    if user is None or not user.is_active:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Account is unavailable.",
        )

    if cleaned != user.full_name:
        previous_name = user.full_name
        user.full_name = cleaned
        user.updated_at = utc_now()
        record_audit_event(
            db,
            is_demo=False,
            user_id=user.id,
            invoice_id=None,
            event_type="auth.profile_updated",
            actor_type=AuditActorType.USER,
            actor_label=cleaned,
            summary="Updated user profile details.",
            metadata_json={
                "changed_fields": {"full_name": {"before": previous_name, "after": cleaned}}
            },
        )
        db.commit()
        db.refresh(user)
    return user


def change_user_password(
    db: Session,
    *,
    settings: Settings,
    user_id: uuid.UUID,
    current_password: str,
    new_password: str,
) -> AuthSessionBundle:
    """Change password, bump token_version, revoke prior refresh tokens, and rotate session."""
    validate_password_policy(new_password, field_name="new_password")
    user = db.scalar(select(User).where(User.id == user_id).with_for_update())
    if user is None or not user.is_active:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_TOKEN_INVALID",
            message="Account is unavailable.",
        )

    if not verify_password(current_password, user.password_hash):
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message="Current password is incorrect.",
        )

    if verify_password(new_password, user.password_hash):
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="PASSWORD_SAME_AS_CURRENT",
            message="New password must differ from current password.",
        )

    now = utc_now()
    user.password_hash = hash_password(new_password)
    user.password_updated_at = now
    user.updated_at = now
    user.token_version += 1

    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )

    bundle, _ = _mint_session_bundle(db, settings=settings, user=user)
    record_audit_event(
        db,
        is_demo=False,
        user_id=user.id,
        invoice_id=None,
        event_type="auth.password_changed",
        actor_type=AuditActorType.USER,
        actor_label=user.full_name,
        summary="Password updated and previous sessions revoked.",
        metadata_json={"token_version": user.token_version},
    )
    db.commit()
    db.refresh(user)
    return bundle


def request_password_reset(
    db: Session,
    *,
    settings: Settings,
    notifier: PasswordResetNotifier,
    email: str,
) -> None:
    """Issue single-use password reset token silently without enumerating account presence."""
    norm_email = normalize_email(email)
    user = db.scalar(select(User).where(User.email == norm_email).with_for_update())
    if user is None or not user.is_active or not user.password_hash.startswith("$argon2id$"):
        return

    now = utc_now()
    expires_at = now + timedelta(seconds=settings.PASSWORD_RESET_TOKEN_TTL_SECONDS)
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=now)
    )

    raw_token = generate_opaque_token()
    reset_row = PasswordResetToken(
        id=uuid.uuid4(),
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=expires_at,
    )
    db.add(reset_row)
    db.commit()

    reset_url = build_trusted_reset_url(raw_token, settings)
    notifier.send(
        PasswordResetMessage(
            to_email=user.email,
            full_name=user.full_name,
            reset_url=reset_url,
            token=raw_token,
            expires_at=expires_at,
        )
    )


def reset_user_password(
    db: Session,
    *,
    token: str,
    new_password: str,
) -> None:
    """Consume single-use password reset token, update password, and revoke all sessions."""
    validate_password_policy(new_password, field_name="new_password")
    token_digest = hash_token(token.strip())
    reset_row = db.scalar(
        select(PasswordResetToken)
        .where(PasswordResetToken.token_hash == token_digest)
        .with_for_update()
    )

    now = utc_now()
    if (
        reset_row is None
        or reset_row.used_at is not None
        or _as_utc(reset_row.expires_at) <= now
    ):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_OR_EXPIRED_RESET_TOKEN",
            message="Password reset token is invalid or has expired.",
        )

    user = db.scalar(select(User).where(User.id == reset_row.user_id).with_for_update())
    if user is None or not user.is_active or not user.password_hash.startswith("$argon2id$"):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_OR_EXPIRED_RESET_TOKEN",
            message="Password reset token is invalid or has expired.",
        )

    user.password_hash = hash_password(new_password)
    user.password_updated_at = now
    user.updated_at = now
    user.token_version += 1
    reset_row.used_at = now

    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    record_audit_event(
        db,
        is_demo=False,
        user_id=user.id,
        invoice_id=None,
        event_type="auth.password_reset",
        actor_type=AuditActorType.USER,
        actor_label=user.full_name,
        summary="Completed password reset and revoked all active sessions.",
        metadata_json={"token_version": user.token_version},
    )
    db.commit()
