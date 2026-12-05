from datetime import UTC, datetime
from enum import StrEnum


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(UTC)


class InvoiceStatus(StrEnum):
    UPLOADED = "uploaded"
    EXTRACTING = "extracting"
    NEEDS_REVIEW = "needs_review"
    APPROVED = "approved"
    REJECTED = "rejected"
    FAILED = "failed"


class SourceType(StrEnum):
    UPLOAD = "upload"
    DEMO_SEED = "demo_seed"
    DEMO_SAMPLE = "demo_sample"


class ValidationStatus(StrEnum):
    PENDING = "pending"
    PASSED = "passed"
    WARNING = "warning"
    FAILED = "failed"


class DuplicateStatus(StrEnum):
    NONE = "none"
    POTENTIAL_DUPLICATE = "potential_duplicate"


class AuditActorType(StrEnum):
    USER = "user"
    OPERATOR = "operator"
    SYSTEM = "system"
    DEMO_SEED = "demo_seed"
