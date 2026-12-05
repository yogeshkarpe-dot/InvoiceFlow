import re

_VENDOR_PUNCT_RE = re.compile(r"[^\w\s]+", re.UNICODE)
_WHITESPACE_RE = re.compile(r"\s+")
_INV_NUM_STRIP_RE = re.compile(r"[^A-Z0-9]+")


def normalize_vendor_name(name: str) -> str:
    """Return canonical lowercase key for vendor matching within a workspace."""
    cleaned = _VENDOR_PUNCT_RE.sub(" ", name.strip().lower())
    return _WHITESPACE_RE.sub(" ", cleaned).strip()


def normalize_invoice_number(invoice_number: str) -> str:
    """Return uppercase alphanumeric key for duplicate & uniqueness checks."""
    return _INV_NUM_STRIP_RE.sub("", invoice_number.strip().upper())
