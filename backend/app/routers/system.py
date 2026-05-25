"""System endpoints: health, metrics, task listing, downloads, cancel, WebSocket."""

import hashlib
import hmac
import shutil
import time
from pathlib import Path

import psutil
from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect, Query

from app.config import get_settings
from app.services.task_manager import get_task_manager
from app.services.file_manager import get_file_manager, UPLOAD_DIR, OUTPUT_DIR
from app.services.ffmpeg import get_ffmpeg
from fastapi.responses import FileResponse

router = APIRouter()


@router.get("/health")
async def health():
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    return {
        "status": "healthy",
        "redis": tm.redis_connected,
        "gpu": ffmpeg.gpu_available,
    }


@router.get("/api/metrics")
async def metrics():
    tm = get_task_manager()
    fm = get_file_manager()
    disk = psutil.disk_usage("/")
    return {
        "disk_usage_percent": disk.percent,
        "disk_free_gb": round(disk.free / (1024**3), 2),
        "cpu_percent": psutil.cpu_percent(interval=0.1),
        "memory_percent": psutil.virtual_memory().percent,
        "active_tasks": len([
            t for t in tm.get_all().values()
            if t.get("status") == "processing"
        ]),
        "uploads_size_mb": round(fm.get_dir_size_mb(UPLOAD_DIR), 2),
        "outputs_size_mb": round(fm.get_dir_size_mb(OUTPUT_DIR), 2),
    }


# ---- Tool task endpoints ----

@router.get("/api/tools/tasks")
async def list_all_tool_tasks():
    """Get all tool tasks."""
    tm = get_task_manager()
    return tm.get_all(task_type="tool")


@router.get("/api/tools/progress/{task_id}")
async def get_tool_progress(task_id: str):
    """Get progress of a tool task."""
    tm = get_task_manager()
    task = tm.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.get("/api/tools/download/{task_id}")
async def download_tool_result(task_id: str, token: str = Query(default=None)):
    """Download the result of a completed tool task."""
    tm = get_task_manager()
    task = tm.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task["status"] != "completed":
        raise HTTPException(status_code=400, detail="Task not completed")
    if not task.get("output_file"):
        raise HTTPException(status_code=404, detail="Output file not found")

    # Verify signed URL token if provided
    if token:
        settings = get_settings()
        if not verify_download_token(task_id, token, settings.signed_url_secret, settings.signed_url_ttl):
            raise HTTPException(status_code=403, detail="Invalid or expired download link")

    file_path = Path(task["output_file"])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    # Determine media type
    output_type = task.get("output_type", "video")
    media_type = "video/mp4"
    if output_type == "audio":
        media_type = "audio/mpeg"
    elif output_type == "image":
        media_type = "image/png"

    suffix = file_path.suffix.lower()
    type_map = {
        ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
        ".png": "image/png", ".webp": "image/webp",
        ".gif": "image/gif", ".mp3": "audio/mpeg",
        ".wav": "audio/wav", ".flac": "audio/flac",
        ".aac": "audio/aac", ".ogg": "audio/ogg",
        ".webm": "video/webm", ".mkv": "video/x-matroska",
        ".mov": "video/quicktime", ".avi": "video/x-msvideo",
        ".srt": "text/plain", ".vtt": "text/vtt",
    }
    if suffix in type_map:
        media_type = type_map[suffix]

    return FileResponse(path=file_path, media_type=media_type, filename=file_path.name)


@router.delete("/api/tools/cancel/{task_id}")
async def cancel_task(task_id: str):
    """Cancel/delete a task."""
    tm = get_task_manager()
    fm = get_file_manager()
    task = tm.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    tm.delete(task_id)
    fm.cleanup_task(task_id)
    return {"message": "Task cancelled"}


@router.delete("/api/tools/clear-completed")
async def clear_completed_tasks():
    """Clear all completed/failed tasks."""
    tm = get_task_manager()
    fm = get_file_manager()
    tasks = tm.get_all(task_type="tool")
    cleared_count = 0

    for task_id, task in list(tasks.items()):
        if task.get("status") in ["completed", "failed"]:
            tm.delete(task_id)
            fm.cleanup_task(task_id)
            cleared_count += 1

    return {"message": f"Cleared {cleared_count} completed tasks"}


# ---- Signed download URLs ----

@router.get("/api/tools/signed-url/{task_id}")
async def get_signed_download_url(task_id: str):
    """Generate a signed download URL with expiry."""
    tm = get_task_manager()
    settings = get_settings()
    task = tm.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task["status"] != "completed":
        raise HTTPException(status_code=400, detail="Task not completed")

    token = generate_download_token(task_id, settings.signed_url_secret, settings.signed_url_ttl)
    return {
        "url": f"/api/tools/download/{task_id}?token={token}",
        "expires_in": settings.signed_url_ttl,
    }


def generate_download_token(task_id: str, secret: str, ttl: int) -> str:
    """Generate HMAC-signed token with expiry."""
    expires = int(time.time()) + ttl
    message = f"{task_id}:{expires}"
    signature = hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()
    return f"{expires}:{signature}"


def verify_download_token(task_id: str, token: str, secret: str, ttl: int) -> bool:
    """Verify HMAC-signed download token."""
    try:
        parts = token.split(":", 1)
        if len(parts) != 2:
            return False
        expires, signature = int(parts[0]), parts[1]
        if time.time() > expires:
            return False
        message = f"{task_id}:{expires}"
        expected = hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()
        return hmac.compare_digest(signature, expected)
    except (ValueError, TypeError):
        return False


# ---- WebSocket ----

@router.websocket("/api/ws/tasks")
async def websocket_tasks(websocket: WebSocket):
    """WebSocket endpoint for real-time task updates."""
    tm = get_task_manager()
    await tm.ws_manager.connect(websocket)
    try:
        while True:
            # Keep connection alive, receive any client messages
            data = await websocket.receive_text()
            # Client can request current state
            if data == "get_all":
                tasks = tm.get_all(task_type="tool")
                await websocket.send_json({"type": "all_tasks", "data": tasks})
    except WebSocketDisconnect:
        tm.ws_manager.disconnect(websocket)
    except Exception:
        tm.ws_manager.disconnect(websocket)


# ---- Stem task endpoints (legacy) ----

@router.get("/api/stem-tasks")
async def list_stem_tasks():
    """Get all stem separation tasks."""
    tm = get_task_manager()
    return tm.get_all(task_type="stem")
