from typing import Any
from uuid import UUID

from fastapi import status

from app.core.errors import AppError


def validate_workspace_owner(*, is_demo: bool, user_id: UUID | None) -> None:
    """Enforce invariant: demo records have no user_id; live workspace records require user_id."""
    if is_demo:
        if user_id is not None:
            raise ValueError("Demo workspace operations must not target a user_id.")
        return

    if user_id is None:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="AUTH_REQUIRED",
            message="Authenticated user context is required.",
        )


def workspace_conditions(model: Any, *, is_demo: bool, user_id: UUID | None) -> tuple[Any, ...]:
    """Return mandatory SQLAlchemy filter predicates scoping every query to one workspace."""
    validate_workspace_owner(is_demo=is_demo, user_id=user_id)
    if is_demo:
        return (model.is_demo.is_(True), model.user_id.is_(None))
    return (model.is_demo.is_(False), model.user_id == user_id)
