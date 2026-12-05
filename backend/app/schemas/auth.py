from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    passcode: str = Field(min_length=1, max_length=256)


class LoginResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    mode: Literal["operator"] = "operator"
    expires_at: datetime


class SessionStatusResponse(BaseModel):
    authenticated: bool
    mode: Literal["demo", "operator"]
    expires_at: datetime | None = None
