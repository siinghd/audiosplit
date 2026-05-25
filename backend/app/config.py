import os
from pydantic_settings import BaseSettings
from typing import List, Optional


class Settings(BaseSettings):
    # CORS
    cors_origins: List[str] = ["https://mediatools.hsingh.app"]

    # Upload limits
    max_upload_size_mb: int = 500

    # Rate limiting
    rate_limit_per_minute: int = 30
    rate_limit_heavy_per_minute: int = 5

    # Thread pool
    thread_pool_workers: int = 4

    # Redis
    redis_url: str = "rediss://redis.hsingh.app:6379/0"
    redis_password: Optional[str] = None
    task_expiry: int = 300  # seconds

    # Cleanup
    cleanup_interval_hours: int = 1
    cleanup_max_age_hours: int = 24

    # FFmpeg
    ffmpeg_preset: str = "fast"
    ffmpeg_crf: int = 18
    enable_gpu: bool = False

    # Security
    api_key: Optional[str] = None
    signed_url_secret: str = "mediatools-default-secret-change-me"
    signed_url_ttl: int = 3600  # 1 hour

    model_config = {
        "env_prefix": "MT_",
        "env_file": ".env",
        "extra": "ignore",
    }


# Singleton
_settings: Optional[Settings] = None


def get_settings() -> Settings:
    global _settings
    if _settings is None:
        _settings = Settings()
    return _settings
