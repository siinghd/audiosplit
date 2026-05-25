"""Slim app factory with lifespan + middleware registration."""

import asyncio
import logging
import os
import subprocess
import sys

from contextlib import asynccontextmanager
from concurrent.futures import ThreadPoolExecutor

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config import get_settings
from app.middleware.rate_limit import get_limiter
from app.middleware.security import SecurityHeadersMiddleware, FileSizeMiddleware, APIKeyMiddleware
from app.middleware.logging_mw import RequestLoggingMiddleware
from app.services.file_manager import cleanup_scheduler
from app.routers import stems, video_tools, audio_tools, image_tools, system

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","message":"%(message)s"}',
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger(__name__)

# Set audio backend
os.environ["TORCHAUDIO_BACKEND"] = "soundfile"

# Thread pool for parallel operations
settings = get_settings()
executor = ThreadPoolExecutor(max_workers=settings.thread_pool_workers)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: startup and shutdown."""
    logger.info("MediaTools API starting up...")

    # Check FFmpeg
    try:
        subprocess.run(["ffmpeg", "-version"], capture_output=True, check=True)
        logger.info("FFmpeg found")
    except Exception:
        logger.warning("FFmpeg not found")

    # Start cleanup scheduler
    cleanup_task = asyncio.create_task(cleanup_scheduler())

    yield

    # Shutdown
    cleanup_task.cancel()
    try:
        await cleanup_task
    except asyncio.CancelledError:
        pass
    logger.info("MediaTools API shutting down...")


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    app = FastAPI(title="MediaTools API", lifespan=lifespan)

    # Rate limiter
    limiter = get_limiter()
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # GZip compression for JSON responses
    app.add_middleware(GZipMiddleware, minimum_size=1000)

    # Security headers
    app.add_middleware(SecurityHeadersMiddleware)

    # File size check
    app.add_middleware(FileSizeMiddleware)

    # API key (optional)
    app.add_middleware(APIKeyMiddleware)

    # Request logging
    app.add_middleware(RequestLoggingMiddleware)

    # Register routers
    app.include_router(system.router)
    app.include_router(stems.router)
    app.include_router(video_tools.router)
    app.include_router(audio_tools.router)
    app.include_router(image_tools.router)

    return app


app = create_app()
