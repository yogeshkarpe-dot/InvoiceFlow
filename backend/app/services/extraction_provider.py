from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any

from app.schemas.extraction import ExtractedInvoiceData
from app.services.file_validation import ValidatedUpload


@dataclass(frozen=True, slots=True)
class ProviderExtractionOutput:
    """Normalized extraction result returned by any ExtractionProvider implementation."""

    provider_name: str
    model: str
    prompt_version: str
    extracted: ExtractedInvoiceData
    raw_payload: dict[str, Any]
    demo_asset_key: str | None = None


class ExtractionProvider(ABC):
    """Abstraction decoupling invoice extraction callers from live Gemini vs demo fixtures."""

    provider_name: str

    @abstractmethod
    def extract(self, target: ValidatedUpload | str) -> ProviderExtractionOutput:
        """Extract structured invoice data from a validated upload or synthetic sample key."""
