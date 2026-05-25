"""Security middleware: restricted CORS, security headers, file size check."""

import logging
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response, JSONResponse

from app.config import get_settings

logger = logging.getLogger(__name__)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Add security headers to all responses."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response


class FileSizeMiddleware(BaseHTTPMiddleware):
    """Check Content-Length header at middleware level."""

    async def dispatch(self, request: Request, call_next):
        settings = get_settings()
        max_size = settings.max_upload_size_mb * 1024 * 1024

        content_length = request.headers.get("content-length")
        if content_length and int(content_length) > max_size:
            return JSONResponse(
                status_code=413,
                content={
                    "detail": f"File too large. Maximum size is {settings.max_upload_size_mb}MB"
                },
            )

        return await call_next(request)


class APIKeyMiddleware(BaseHTTPMiddleware):
    """Optional API key validation for programmatic access."""

    async def dispatch(self, request: Request, call_next):
        settings = get_settings()

        # Skip if no API key configured
        if not settings.api_key:
            return await call_next(request)

        # Skip non-API routes
        if not request.url.path.startswith("/api/"):
            return await call_next(request)

        # Skip health check and WebSocket
        if request.url.path in ("/health", "/api/ws/tasks"):
            return await call_next(request)

        # Check for API key in header
        api_key = request.headers.get("X-API-Key")
        if api_key and api_key == settings.api_key:
            return await call_next(request)

        # Allow requests without API key (browser usage)
        # API key is optional - only blocks if wrong key provided
        if api_key and api_key != settings.api_key:
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid API key"},
            )

        return await call_next(request)
