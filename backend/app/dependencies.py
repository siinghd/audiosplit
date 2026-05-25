"""FastAPI dependency injection providers."""

from app.config import Settings, get_settings
from app.services.task_manager import TaskManager, get_task_manager
from app.services.file_manager import FileManager, get_file_manager
from app.services.ffmpeg import FFmpegService, get_ffmpeg


def dep_settings() -> Settings:
    return get_settings()


def dep_task_manager() -> TaskManager:
    return get_task_manager()


def dep_file_manager() -> FileManager:
    return get_file_manager()


def dep_ffmpeg() -> FFmpegService:
    return get_ffmpeg()
