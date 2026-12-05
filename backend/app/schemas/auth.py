from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.core.security import normalize_email


class UserProfileResponse(BaseModel):
    id: UUID
    email: str
    full_name: str
    is_active: bool
    created_at: datetime
    password_updated_at: datetime
    last_login_at: datetime | None = None


class AuthTokenResponse(BaseModel):
    """Short-lived JWT returned to memory; refresh token lives strictly in an HttpOnly cookie."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    mode: Literal["user"] = "user"
    expires_at: datetime
    user: UserProfileResponse


class SessionStatusResponse(BaseModel):
    authenticated: bool
    mode: Literal["demo", "user"]
    expires_at: datetime | None = None
    user: UserProfileResponse | None = None


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def _clean_full_name(cls, value: str) -> str:
        cleaned = " ".join(value.replace("\x00", "").split())
        if len(cleaned) < 2:
            raise ValueError("full_name must contain at least 2 non-whitespace characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: str) -> str:
        return normalize_email(value)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: str) -> str:
        return normalize_email(value)


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)

    @field_validator("full_name")
    @classmethod
    def _clean_full_name(cls, value: str) -> str:
        cleaned = " ".join(value.replace("\x00", "").split())
        if len(cleaned) < 2:
            raise ValueError("full_name must contain at least 2 non-whitespace characters.")
        return cleaned


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: str) -> str:
        return normalize_email(value)


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


class LogoutRequest(BaseModel):
    revoke_all: bool = False


class ActionMessageResponse(BaseModel):
    ok: bool = True
    message: str
