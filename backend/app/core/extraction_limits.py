"""Bounded single-instance Gemini admission and attempt budgets (one Uvicorn worker)."""

import threading
import time
from collections import deque
from contextlib import contextmanager

from app.core.config import Settings
from app.core.errors import AppError


class ExtractionLimits:
    def __init__(self, clock=time.monotonic):
        self._clock = clock
        self._lock = threading.Lock()
        self._attempts: deque[float] = deque()
        self._active = 0

    @contextmanager
    def slot(self, settings: Settings):
        if not settings.LIVE_EXTRACTION_ENABLED:
            raise AppError(status_code=503, code="LIVE_EXTRACTION_DISABLED",
                           message="Live extraction is disabled. Use synthetic demo samples.")
        with self._lock:
            if self._active >= settings.EXTRACTION_MAX_CONCURRENT:
                raise AppError(status_code=429, code="EXTRACTION_BUSY",
                               message="Extraction capacity is busy. Please retry shortly.")
            self._active += 1
        try:
            yield
        finally:
            with self._lock:
                self._active -= 1

    def consume(self, settings: Settings):
        """Count every SDK generation attempt, including retries and failures, atomically."""
        now = self._clock()
        with self._lock:
            while self._attempts and self._attempts[0] <= now - 86400:
                self._attempts.popleft()
            recent = sum(stamp > now - 60 for stamp in self._attempts)
            if (recent >= settings.EXTRACTION_REQUESTS_PER_MINUTE
                    or len(self._attempts) >= settings.EXTRACTION_REQUESTS_PER_DAY):
                raise AppError(status_code=429, code="EXTRACTION_BUDGET_EXHAUSTED",
                               message="Extraction budget exhausted. Try the synthetic demo.")
            self._attempts.append(now)

    def reset(self):
        """Test isolation only; never exposed as an API."""
        with self._lock:
            assert self._active == 0
            self._attempts.clear()


extraction_limits = ExtractionLimits()
