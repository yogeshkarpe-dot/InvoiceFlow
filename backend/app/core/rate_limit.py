import hmac
import ipaddress
import threading
import time
from collections import deque

from fastapi import Request, status

from app.core.config import get_settings
from app.core.errors import AppError


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter suitable for single-worker deployments."""

    def __init__(self) -> None:
        self._buckets: dict[tuple[str, str], deque[float]] = {}
        self._windows: dict[tuple[str, str], int] = {}
        self._lock = threading.Lock()

    def check(self, *, scope: str, key: str, limit: int, window_seconds: int = 60) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        bucket_key = (scope, key)

        with self._lock:
            if bucket_key not in self._buckets:
                stale = [k for k, q in self._buckets.items()
                         if not q or q[-1] <= now - self._windows[k]]
                for key in stale:
                    del self._buckets[key]
                    del self._windows[key]
                if len(self._buckets) >= 4096:
                    raise AppError(status_code=429, code="RATE_LIMITED",
                                   message="Rate limiter capacity reached. Please retry later.")
                self._buckets[bucket_key] = deque()
                self._windows[bucket_key] = window_seconds
            timestamps = self._buckets[bucket_key]
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) >= limit:
                raise AppError(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    code="RATE_LIMITED",
                    message="Too many requests. Please wait before trying again.",
                    details={"scope": scope, "retry_after_seconds": window_seconds},
                )

            timestamps.append(now)

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()
            self._windows.clear()


rate_limiter = SlidingWindowRateLimiter()


def get_client_ip(request: Request) -> str:
    """Forwarded addresses are trusted only from the authenticated Pages proxy."""
    secret = get_settings().PROXY_SHARED_SECRET
    forwarded = request.headers.get("x-forwarded-for")
    supplied = request.headers.get("x-invoiceflow-proxy-secret", "")
    if forwarded and secret and hmac.compare_digest(secret.encode(), supplied.encode()):
        first_hop = forwarded.split(",")[0].strip()
        try:
            return str(ipaddress.ip_address(first_hop))
        except ValueError:
            pass
    if request.client and request.client.host:
        return request.client.host
    return "unknown"
