"""Small ASGI boundary: authenticate the production proxy and bound bodies before parsing."""

import asyncio
import hmac
import threading
import uuid

from starlette.formparsers import MultiPartParser

from app.core.config import Settings
from app.core.errors import error_response


class HttpGuard:
    def __init__(self, app, settings: Settings):
        self.app = app
        self.settings = settings
        self._upload_slots = threading.BoundedSemaphore(3)
        self._password_slots = threading.BoundedSemaphore(2)
        # The body cap below prevents multipart uploads from reaching the disk spool threshold.
        MultiPartParser.spool_max_size = settings.MAX_UPLOAD_BYTES + 65_537

    async def __call__(self, scope, receive, send):
        path = scope.get("path", "")
        slot = None
        if scope["type"] == "http":
            if path == "/api/v1/invoices/upload":
                slot = self._upload_slots
            elif path in {"/api/v1/auth/register", "/api/v1/auth/login",
                          "/api/v1/auth/change-password", "/api/v1/auth/reset-password"}:
                slot = self._password_slots
        if slot is not None and not slot.acquire(blocking=False):
            response = error_response(status_code=429, code="SERVER_BUSY",
                                      message="Server capacity is busy. Please retry shortly.")
            return await response(scope, receive, send)
        try:
            await self._handle(scope, receive, send)
        finally:
            if slot is not None:
                slot.release()

    async def _handle(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope.get("headers", []))
        path = scope.get("path", "")
        request_id = uuid.uuid4().hex
        scope.setdefault("state", {})["request_id"] = request_id

        async def secured_send(message):
            if message["type"] == "http.response.start":
                extra = [(b"x-content-type-options", b"nosniff"),
                         (b"referrer-policy", b"no-referrer"),
                         (b"x-request-id", request_id.encode())]
                if "/demo/assets/" not in path:
                    extra.append((b"cache-control", b"no-store"))
                message["headers"] = [
                    (key, value) for key, value in message.get("headers", [])
                    if key.lower() not in {key for key, _ in extra}] + extra
            await send(message)

        async def reject(status, code, message):
            response = error_response(status_code=status, code=code, message=message)
            await response(scope, receive, secured_send)

        if (self.settings.APP_ENV == "production" and path.startswith("/api/")
                and path != "/api/v1/health"):
            supplied = headers.get(b"x-invoiceflow-proxy-secret", b"")
            if not hmac.compare_digest(supplied, self.settings.PROXY_SHARED_SECRET.encode()):
                return await reject(403, "PROXY_AUTH_REQUIRED", "Use the application API proxy.")
        limit = (self.settings.MAX_UPLOAD_BYTES + 65_536
                 if path == "/api/v1/invoices/upload" else 1_048_576)
        try:
            declared = int(headers.get(b"content-length", b"0"))
        except ValueError:
            return await reject(400, "BAD_REQUEST", "Invalid Content-Length.")
        if declared < 0 or declared > limit:
            return await reject(413, "PAYLOAD_TOO_LARGE", "Request body exceeds the allowed limit.")
        chunks = []
        total = 0
        try:
            async with asyncio.timeout(15):
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return
                    chunk = message.get("body", b"")
                    total += len(chunk)
                    if total > limit:
                        return await reject(413, "PAYLOAD_TOO_LARGE",
                                            "Request body exceeds the allowed limit.")
                    chunks.append(chunk)
                    if not message.get("more_body", False):
                        break
        except TimeoutError:
            return await reject(408, "REQUEST_TIMEOUT", "Request body transfer timed out.")
        replayed = False

        async def buffered_receive():
            nonlocal replayed
            if not replayed:
                replayed = True
                return {"type": "http.request", "body": b"".join(chunks), "more_body": False}
            return await receive()

        await self.app(scope, buffered_receive, secured_send)
