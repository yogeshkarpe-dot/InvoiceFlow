import logging
import smtplib
from collections import deque
from dataclasses import dataclass
from datetime import datetime
from email.message import EmailMessage
from threading import Lock
from typing import Protocol
from urllib.parse import urlparse

from fastapi import status

from app.core.config import Settings
from app.core.errors import AppError

logger = logging.getLogger("invoiceflow.password_reset")


@dataclass(frozen=True, slots=True)
class PasswordResetMessage:
    to_email: str
    full_name: str
    reset_url: str
    token: str
    expires_at: datetime


class PasswordResetNotifier(Protocol):
    def send(self, message: PasswordResetMessage) -> None:
        """Deliver a single-use password reset message without logging raw secrets."""


class DevPasswordResetOutbox:
    """In-memory bounded non-production outbox for automated testing & local development."""

    def __init__(self, maxlen: int = 50) -> None:
        self._items: deque[PasswordResetMessage] = deque(maxlen=maxlen)
        self._lock = Lock()

    def push(self, message: PasswordResetMessage) -> None:
        with self._lock:
            self._items.append(message)

    def latest_for(self, email: str) -> PasswordResetMessage | None:
        normalized = email.strip().lower()
        with self._lock:
            for item in reversed(self._items):
                if item.to_email == normalized:
                    return item
            return None

    def clear(self) -> None:
        with self._lock:
            self._items.clear()


dev_password_reset_outbox = DevPasswordResetOutbox()


def build_trusted_reset_url(raw_token: str, settings: Settings) -> str:
    """Build password reset link strictly from configured trusted server base URL."""
    base = settings.trusted_frontend_base_url_clean
    parsed = urlparse(base)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise AppError(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="AUTH_NOT_CONFIGURED",
            message="Trusted frontend URL is not configured cleanly.",
        )
    if settings.APP_ENV.strip().lower() == "production" and parsed.scheme != "https":
        raise AppError(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="AUTH_NOT_CONFIGURED",
            message="Production frontend base URL must use HTTPS.",
        )
    return f"{base}/reset-password?token={raw_token}"


class SmtpOrOutboxPasswordResetNotifier:
    """Deliver password resets via configured free SMTP or non-production local outbox."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def send(self, message: PasswordResetMessage) -> None:
        if self._settings.SMTP_HOST.strip():
            try:
                self._send_via_smtp(message)
            except (smtplib.SMTPException, OSError) as exc:
                # Keep the public recovery response independent of account presence,
                # including delivery outages. Never log SMTP text, recipient or link.
                logger.error("Password reset delivery failed (type=%s).", type(exc).__name__)
            return

        env = self._settings.APP_ENV.strip().lower()
        if env in {"development", "test"}:
            dev_password_reset_outbox.push(message)
            logger.info("Password reset token queued in non-production outbox.")
            return

        logger.warning("Password reset requested while SMTP delivery is unconfigured.")

    def _send_via_smtp(self, message: PasswordResetMessage) -> None:
        email_msg = EmailMessage()
        sender = self._settings.SMTP_FROM.strip() or "noreply@invoiceflow.local"
        email_msg["Subject"] = "Reset your InvoiceFlow AI password"
        email_msg["From"] = sender
        email_msg["To"] = message.to_email
        email_msg.set_content(
            f"Hello {message.full_name},\n\n"
            "A password reset was requested for your InvoiceFlow AI workspace.\n"
            f"Reset link (expires at {message.expires_at.isoformat()}):\n"
            f"{message.reset_url}\n\n"
            "If you did not request this, you can safely ignore this message.\n"
        )

        host = self._settings.SMTP_HOST.strip()
        with smtplib.SMTP(host, self._settings.SMTP_PORT, timeout=10) as client:
            if self._settings.SMTP_USE_TLS:
                client.starttls()
            if self._settings.SMTP_USER.strip() and self._settings.SMTP_PASSWORD:
                client.login(self._settings.SMTP_USER.strip(), self._settings.SMTP_PASSWORD)
            client.send_message(email_msg)
        logger.info("Password reset notification dispatched via SMTP.")
