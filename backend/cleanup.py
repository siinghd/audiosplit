#!/usr/bin/env python3
"""
Cleanup script to remove old processed files
Run this periodically to save disk space
"""
import os
import time
import shutil
from pathlib import Path

UPLOAD_DIR = Path("uploads")
OUTPUT_DIR = Path("outputs")
MAX_AGE_HOURS = 24  # Delete files older than 24 hours

def cleanup_old_files():
    """Remove files older than MAX_AGE_HOURS"""
    now = time.time()
    max_age_seconds = MAX_AGE_HOURS * 3600

    deleted_count = 0
    freed_space = 0

    # Cleanup uploads
    for file_path in UPLOAD_DIR.glob("*"):
        if file_path.is_file():
            age = now - file_path.stat().st_mtime
            if age > max_age_seconds:
                size = file_path.stat().st_size
                file_path.unlink()
                deleted_count += 1
                freed_space += size

    # Cleanup outputs
    for dir_path in OUTPUT_DIR.glob("*"):
        if dir_path.is_dir():
            age = now - dir_path.stat().st_mtime
            if age > max_age_seconds:
                size = sum(f.stat().st_size for f in dir_path.rglob('*') if f.is_file())
                shutil.rmtree(dir_path)
                deleted_count += 1
                freed_space += size

    print(f"Cleaned up {deleted_count} items, freed {freed_space / (1024*1024):.2f} MB")

if __name__ == "__main__":
    cleanup_old_files()
