from typing import Annotated

from fastapi import APIRouter, Depends, Request, status

from app.api.deps import AuthContext, get_optional_auth
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.rate_limit import get_client_ip, rate_limiter
from app.core.security import issue_operator_token, verify_passcode
from app.schemas.auth import LoginRequest, LoginResponse, SessionStatusResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/session", response_model=SessionStatusResponse)
def get_session(
    auth: Annotated[AuthContext, Depends(get_optional_auth)],
) -> SessionStatusResponse:
    """Return current session mode (demo vs authenticated operator)."""
    return SessionStatusResponse(
        authenticated=auth.authenticated,
        mode="operator" if auth.authenticated else "demo",
        expires_at=auth.expires_at,
    )


@router.post("/login", response_model=LoginResponse)
def login_operator(
    payload: LoginRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
) -> LoginResponse:
    """Verify single-operator passcode and issue a signed HMAC bearer token."""
    rate_limiter.check(scope="auth_login", key=get_client_ip(request), limit=5, window_seconds=60)
    if not verify_passcode(payload.passcode, settings):
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Invalid operator passcode.",
        )

    token, expires_at = issue_operator_token(settings)
    return LoginResponse(access_token=token, expires_at=expires_at)


@router.post("/logout")
def logout_operator() -> dict[str, bool]:
    """Stateless logout acknowledgement; client clears sessionStorage token."""
    return {"ok": True}
