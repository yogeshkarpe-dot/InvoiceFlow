import logging
import sys
import time
from collections.abc import Awaitable, Callable

from fastapi import Request, Response


def configure_logging(level: str = "INFO") -> None:
    """Configure root structured console logging for the FastAPI monolith."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    logging.basicConfig(
        level=numeric_level,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%SZ",
        stream=sys.stdout,
        force=True,
    )
    # Parser warnings can include fragments of the untrusted uploaded document.
    logging.getLogger("pypdf").setLevel(logging.CRITICAL)
    for name, logger in logging.root.manager.loggerDict.items():
        if name.startswith("invoiceflow") and isinstance(logger, logging.Logger):
            logger.disabled = False


async def request_logging_middleware(
    request: Request,
    call_next: Callable[[Request], Awaitable[Response]],
) -> Response:
    """Log HTTP method, path, status code, and latency without leaking headers or secrets."""
    logger = logging.getLogger("invoiceflow.http")
    start = time.perf_counter()
    response = await call_next(request)
    duration_ms = round((time.perf_counter() - start) * 1000, 2)
    logger.info(
        "%s %s -> %s (%.2f ms) request_id=%s",
        request.method,
        request.url.path,
        response.status_code,
        duration_ms,
        getattr(request.state, "request_id", "unavailable"),
    )
    return response
