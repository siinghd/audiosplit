"""Centralized file operations: upload handling, output dirs, cleanup."""

import asyncio
import logging
import shutil
import time
import uuid
from pathlib import Path
from typing import Optional

from fastapi import UploadFile

from app.config import get_settings
from app.utils.sanitizers import sanitize_filename

logger = logging.getLogger(__name__)

UPLOAD_DIR = Path("uploads")
OUTPUT_DIR = Path("outputs")
UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)


class FileManager:
    """Handles file uploads, output directories, and cleanup."""

    def __init__(self):
        self.upload_dir = UPLOAD_DIR
        self.output_dir = OUTPUT_DIR

    def save_upload(self, task_id: str, file: UploadFile, prefix: str = "") -> Path:
        """Save an uploaded file with sanitized filename."""
        safe_name = sanitize_filename(file.filename or "upload")
        if prefix:
            filename = f"{task_id}_{prefix}_{safe_name}"
        else:
            filename = f"{task_id}_{safe_name}"
        file_path = self.upload_dir / filename
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        return file_path

    def create_output_dir(self, task_id: str) -> Path:
        """Create and return output directory for a task."""
        output_dir = self.output_dir / task_id
        output_dir.mkdir(exist_ok=True)
        return output_dir

    def cleanup_task(self, task_id: str):
        """Remove all files for a task."""
        output_dir = self.output_dir / task_id
        if output_dir.exists():
            shutil.rmtree(output_dir, ignore_errors=True)

        # Remove upload files for this task
        for f in self.upload_dir.glob(f"{task_id}_*"):
            f.unlink(missing_ok=True)
        for f in self.upload_dir.glob(f"temp_{task_id}_*"):
            f.unlink(missing_ok=True)

    def generate_task_id(self) -> str:
        return str(uuid.uuid4())

    def get_dir_size_mb(self, directory: Path) -> float:
        """Get total size of directory in MB."""
        if not directory.exists():
            return 0
        total = sum(f.stat().st_size for f in directory.rglob("*") if f.is_file())
        return total / (1024 * 1024)


async def cleanup_scheduler():
    """Background task that cleans up old files periodically."""
    settings = get_settings()
    interval = settings.cleanup_interval_hours * 3600
    max_age = settings.cleanup_max_age_hours * 3600

    while True:
        try:
            await asyncio.sleep(interval)
            now = time.time()
            deleted_count = 0
            freed_space = 0

            # Cleanup uploads
            for file_path in UPLOAD_DIR.glob("*"):
                if file_path.is_file():
                    age = now - file_path.stat().st_mtime
                    if age > max_age:
                        size = file_path.stat().st_size
                        file_path.unlink(missing_ok=True)
                        deleted_count += 1
                        freed_space += size

            # Cleanup outputs
            for dir_path in OUTPUT_DIR.glob("*"):
                if dir_path.is_dir():
                    age = now - dir_path.stat().st_mtime
                    if age > max_age:
                        size = sum(
                            f.stat().st_size for f in dir_path.rglob("*") if f.is_file()
                        )
                        shutil.rmtree(dir_path, ignore_errors=True)
                        deleted_count += 1
                        freed_space += size

            if deleted_count > 0:
                logger.info(
                    "Cleanup: removed %d items, freed %.2f MB",
                    deleted_count,
                    freed_space / (1024 * 1024),
                )
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error("Cleanup error: %s", e)


# Singleton
_file_manager: Optional[FileManager] = None


def get_file_manager() -> FileManager:
    global _file_manager
    if _file_manager is None:
        _file_manager = FileManager()
    return _file_manager
