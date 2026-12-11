from typing import Annotated
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import (
    AuthContext,
    get_optional_auth,
    get_password_reset_notifier,
    require_authenticated_user,
)
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.rate_limit import get_client_ip, rate_limiter
from app.core.security import constant_time_equals, normalize_email
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    ActionMessageResponse,
    AuthTokenResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    ResetPasswordRequest,
    SessionStatusResponse,
    UserProfileResponse,
)
from app.services.auth_service import (
    AuthSessionBundle,
    authenticate_user_login,
    change_user_password,
    logout_user_session,
    register_user_account,
    request_password_reset,
    reset_user_password,
    rotate_refresh_session,
    update_user_profile,
)
from app.services.password_reset_notifier import PasswordResetNotifier

router = APIRouter(prefix="/auth", tags=["auth"])


def _to_user_profile(user: User) -> UserProfileResponse:
    return UserProfileResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        is_active=user.is_active,
        created_at=user.created_at,
        password_updated_at=user.password_updated_at,
        last_login_at=user.last_login_at,
    )


def _to_auth_response(bundle: AuthSessionBundle) -> AuthTokenResponse:
    return AuthTokenResponse(
        access_token=bundle.access_token,
        expires_at=bundle.access_expires_at,
        user=_to_user_profile(bundle.user),
    )


def _set_auth_cookies(
    response: Response,
    *,
    bundle: AuthSessionBundle,
    settings: Settings,
) -> None:
    response.set_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        value=bundle.refresh_token,
        max_age=settings.REFRESH_TOKEN_TTL_SECONDS,
        path="/api/v1/auth",
        httponly=True,
        secure=settings.refresh_cookie_secure,
        samesite=settings.COOKIE_SAMESITE,
    )
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=bundle.csrf_token,
        max_age=settings.REFRESH_TOKEN_TTL_SECONDS,
        path="/",
        httponly=False,
        secure=settings.refresh_cookie_secure,
        samesite=settings.COOKIE_SAMESITE,
    )


def _clear_auth_cookies(response: Response, *, settings: Settings) -> None:
    response.delete_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        path="/api/v1/auth",
        httponly=True,
        secure=settings.refresh_cookie_secure,
        samesite=settings.COOKIE_SAMESITE,
    )
    response.delete_cookie(
        key=settings.CSRF_COOKIE_NAME,
        path="/",
        httponly=False,
        secure=settings.refresh_cookie_secure,
        samesite=settings.COOKIE_SAMESITE,
    )


def _extract_request_origin(request: Request) -> str | None:
    origin = request.headers.get("origin")
    if origin:
        return origin.strip().rstrip("/")
    referer = request.headers.get("referer")
    if referer:
        parsed = urlparse(referer.strip())
        if parsed.scheme and parsed.netloc:
            return f"{parsed.scheme}://{parsed.netloc}"
    return None


def _verify_csrf_protection(request: Request, settings: Settings) -> None:
    """Enforce Origin allowlist (when sent) + Double-Submit X-CSRF-Token cookie verification."""
    req_origin = _extract_request_origin(request)
    if req_origin is None or req_origin not in settings.trusted_origins_list:
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="CSRF_VALIDATION_FAILED",
            message="Untrusted request origin.",
        )

    cookie_csrf = request.cookies.get(settings.CSRF_COOKIE_NAME)
    header_csrf = request.headers.get("x-csrf-token")
    if not constant_time_equals(cookie_csrf, header_csrf):
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="CSRF_VALIDATION_FAILED",
            message="CSRF validation failed.",
        )


@router.get("/session", response_model=SessionStatusResponse)
def get_session(
    auth: Annotated[AuthContext, Depends(get_optional_auth)],
) -> SessionStatusResponse:
    """Return current session mode (demo vs authenticated user)."""
    return SessionStatusResponse(
        authenticated=auth.authenticated,
        mode="user" if auth.authenticated else "demo",
        expires_at=auth.expires_at,
        user=_to_user_profile(auth.user) if auth.authenticated and auth.user is not None else None,
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
) -> AuthTokenResponse:
    """Register an independent user account, returning in-memory JWT + HttpOnly refresh cookie."""
    rate_limiter.check(
        scope="auth_register", key=get_client_ip(request), limit=5, window_seconds=60
    )
    rate_limiter.check(
        scope="auth_register_global", key="application", limit=50, window_seconds=3600)
    bundle = register_user_account(
        db,
        settings=settings,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
    )
    _set_auth_cookies(response, bundle=bundle, settings=settings)
    return _to_auth_response(bundle)


@router.post("/login", response_model=AuthTokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
) -> AuthTokenResponse:
    """Verify Argon2id credentials, issuing in-memory JWT + HttpOnly refresh cookie."""
    client_ip = get_client_ip(request)
    rate_limiter.check(scope="auth_login_ip", key=client_ip, limit=5, window_seconds=60)
    rate_limiter.check(
        scope="auth_login_email",
        key=normalize_email(payload.email),
        limit=10,
        window_seconds=900,
    )
    bundle = authenticate_user_login(
        db,
        settings=settings,
        email=payload.email,
        password=payload.password,
    )
    _set_auth_cookies(response, bundle=bundle, settings=settings)
    return _to_auth_response(bundle)


@router.post("/refresh", response_model=AuthTokenResponse)
def refresh_session(
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
) -> AuthTokenResponse:
    """Rotate single-use HttpOnly refresh cookie atomically after CSRF verification."""
    rate_limiter.check(
        scope="auth_refresh", key=get_client_ip(request), limit=20, window_seconds=60
    )
    _verify_csrf_protection(request, settings)
    raw_refresh = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    bundle = rotate_refresh_session(db, settings=settings, raw_refresh_token=raw_refresh)
    _set_auth_cookies(response, bundle=bundle, settings=settings)
    return _to_auth_response(bundle)


@router.post("/logout", response_model=ActionMessageResponse)
def logout(
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
    auth: Annotated[AuthContext, Depends(get_optional_auth)],
    payload: LogoutRequest | None = None,
) -> ActionMessageResponse:
    """Revoke refresh cookie/sessions cleanly; validates CSRF when cookie-authenticated."""
    raw_refresh = request.cookies.get(settings.REFRESH_COOKIE_NAME)
    if raw_refresh:
        _verify_csrf_protection(request, settings)
    revoke_all = bool(payload.revoke_all) if payload is not None else False
    logout_user_session(
        db,
        raw_refresh_token=raw_refresh,
        authenticated_user_id=auth.user_id if auth.authenticated else None,
        revoke_all=revoke_all,
    )
    _clear_auth_cookies(response, settings=settings)
    return ActionMessageResponse(ok=True, message="Signed out cleanly.")


@router.get("/profile", response_model=UserProfileResponse)
def get_profile(
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
) -> UserProfileResponse:
    """Return authenticated user profile details."""
    return _to_user_profile(auth.require_user())


@router.patch("/profile", response_model=UserProfileResponse)
def patch_profile(
    payload: ProfileUpdateRequest,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    db: Annotated[Session, Depends(get_db)],
) -> UserProfileResponse:
    """Update display name on authenticated user profile."""
    user = update_user_profile(db, user_id=auth.require_user_id(), full_name=payload.full_name)
    return _to_user_profile(user)


@router.post("/change-password", response_model=AuthTokenResponse)
def change_password(
    payload: ChangePasswordRequest,
    response: Response,
    auth: Annotated[AuthContext, Depends(require_authenticated_user)],
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
) -> AuthTokenResponse:
    """Change password, invalidate other sessions, and rotate active session tokens."""
    user_id = auth.require_user_id()
    rate_limiter.check(
        scope="auth_change_pw",
        key=str(user_id),
        limit=5,
        window_seconds=60,
    )
    bundle = change_user_password(
        db,
        settings=settings,
        user_id=user_id,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    _set_auth_cookies(response, bundle=bundle, settings=settings)
    return _to_auth_response(bundle)


@router.post("/forgot-password", response_model=ActionMessageResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
    notifier: Annotated[PasswordResetNotifier, Depends(get_password_reset_notifier)],
    db: Annotated[Session, Depends(get_db)],
) -> ActionMessageResponse:
    """Issue a single-use password reset token with uniform anti-enumeration response."""
    if settings.APP_ENV == "production" and not settings.SMTP_HOST.strip():
        raise AppError(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="PASSWORD_RECOVERY_UNAVAILABLE",
            message="Password recovery email is unavailable on this portfolio deployment. "
                    "You can explore the public demo without an account.",
        )
    client_ip = get_client_ip(request)
    rate_limiter.check(scope="auth_forgot_ip", key=client_ip, limit=5, window_seconds=60)
    rate_limiter.check(
        scope="auth_forgot_email",
        key=normalize_email(payload.email),
        limit=3,
        window_seconds=900,
    )
    request_password_reset(db, settings=settings, notifier=notifier, email=payload.email)
    return ActionMessageResponse(
        ok=True,
        message=(
            "If an account with that email address exists, password reset instructions "
            "have been issued."
        ),
    )


@router.post("/reset-password", response_model=ActionMessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    response: Response,
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
) -> ActionMessageResponse:
    """Consume single-use password reset token and revoke all active sessions."""
    rate_limiter.check(
        scope="auth_reset_ip", key=get_client_ip(request), limit=5, window_seconds=60
    )
    reset_user_password(db, token=payload.token, new_password=payload.new_password)
    _clear_auth_cookies(response, settings=settings)
    return ActionMessageResponse(
        ok=True,
        message="Password reset successful. Please sign in with your new password.",
    )
