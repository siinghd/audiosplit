"""Unified task management with Redis + in-memory fallback."""

import json
import threading
import logging
from datetime import datetime
from typing import Dict, Optional, List, Any

import redis

from app.config import get_settings

logger = logging.getLogger(__name__)

TASK_PREFIX = "audiosplit:task:"


class ConnectionManager:
    """WebSocket connection manager for broadcasting task updates."""

    def __init__(self):
        self.active_connections: list = []
        self._lock = threading.Lock()

    async def connect(self, websocket):
        await websocket.accept()
        with self._lock:
            self.active_connections.append(websocket)

    def disconnect(self, websocket):
        with self._lock:
            if websocket in self.active_connections:
                self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        data = json.dumps(message)
        disconnected = []
        with self._lock:
            connections = list(self.active_connections)
        for connection in connections:
            try:
                await connection.send_text(data)
            except Exception:
                disconnected.append(connection)
        for conn in disconnected:
            self.disconnect(conn)


class TaskManager:
    """Unified task system replacing dual stem_tasks/tool_tasks."""

    def __init__(self):
        settings = get_settings()
        self._redis: Optional[redis.Redis] = None
        self._memory: Dict[str, dict] = {}
        self._lock = threading.Lock()
        self._task_expiry = settings.task_expiry
        self.ws_manager = ConnectionManager()

        # Try Redis connection
        if settings.redis_password:
            try:
                self._redis = redis.from_url(
                    settings.redis_url,
                    password=settings.redis_password,
                    decode_responses=True,
                    socket_connect_timeout=5,
                    socket_timeout=5,
                )
                self._redis.ping()
                logger.info("Redis connected: %s", settings.redis_url)
            except Exception as e:
                logger.warning("Redis connection failed, using in-memory storage: %s", e)
                self._redis = None
        else:
            logger.info("REDIS_PASSWORD not set, using in-memory storage")

    @property
    def redis_connected(self) -> bool:
        return self._redis is not None

    def get(self, task_id: str) -> Optional[dict]:
        """Get task data."""
        if self._redis:
            try:
                data = self._redis.get(f"{TASK_PREFIX}{task_id}")
                if data:
                    return json.loads(data)
            except Exception as e:
                logger.error("Redis get error: %s", e)
        with self._lock:
            return self._memory.get(task_id)

    def set(self, task_id: str, data: dict):
        """Save task data."""
        if "created_at" not in data:
            data["created_at"] = datetime.now().isoformat()
        with self._lock:
            self._memory[task_id] = data
        if self._redis:
            try:
                self._redis.setex(
                    f"{TASK_PREFIX}{task_id}",
                    self._task_expiry,
                    json.dumps(data),
                )
            except Exception as e:
                logger.error("Redis set error: %s", e)

    def update(self, task_id: str, **kwargs):
        """Update specific fields of a task."""
        task = self.get(task_id)
        if task:
            task.update(kwargs)
            self.set(task_id, task)
        return task

    def delete(self, task_id: str):
        """Delete a task."""
        if self._redis:
            try:
                self._redis.delete(f"{TASK_PREFIX}{task_id}")
            except Exception as e:
                logger.error("Redis delete error: %s", e)
        with self._lock:
            self._memory.pop(task_id, None)

    def get_all(self, task_type: Optional[str] = None) -> Dict[str, dict]:
        """Get all tasks, optionally filtered by task_type."""
        now = datetime.now()
        result = {}

        if self._redis:
            try:
                keys = self._redis.keys(f"{TASK_PREFIX}*")
                for key in keys:
                    task_id = key.replace(TASK_PREFIX, "")
                    data = self._redis.get(key)
                    if data:
                        parsed = json.loads(data)
                        if task_type is None or parsed.get("task_type") == task_type:
                            result[task_id] = parsed
                return result
            except Exception as e:
                logger.error("Redis keys error: %s", e)

        # In-memory fallback with expiry filtering
        expired_ids = []
        with self._lock:
            for task_id, task in self._memory.items():
                if "created_at" in task:
                    try:
                        created = datetime.fromisoformat(task["created_at"])
                        if (now - created).total_seconds() > self._task_expiry:
                            expired_ids.append(task_id)
                            continue
                    except (ValueError, TypeError):
                        pass
                if task_type is None or task.get("task_type") == task_type:
                    result[task_id] = task

            for task_id in expired_ids:
                self._memory.pop(task_id, None)

        return result

    def init_tool_task(
        self,
        task_id: str,
        tool_type: str,
        filename: str,
        output_type: str = "video",
        original_size: Optional[int] = None,
        params: Optional[dict] = None,
    ) -> dict:
        """Initialize a tool task with standard fields."""
        data = {
            "task_type": "tool",
            "type": tool_type,
            "filename": filename,
            "progress": 0,
            "status": "processing",
            "error": None,
            "output_file": None,
            "output_type": output_type,
            "params": params or {},
        }
        if original_size is not None:
            data["original_size"] = original_size
        self.set(task_id, data)
        return data

    def update_progress(
        self,
        task_id: str,
        progress: int,
        status: str,
        error: Optional[str] = None,
        output_file: Optional[str] = None,
        output_type: Optional[str] = None,
        original_size: Optional[int] = None,
        output_size: Optional[int] = None,
    ):
        """Update tool task progress."""
        task = self.get(task_id)
        if not task:
            return
        task["progress"] = progress
        task["status"] = status
        if error is not None:
            task["error"] = error
        if output_file is not None:
            task["output_file"] = output_file
        if output_type is not None:
            task["output_type"] = output_type
        if original_size is not None:
            task["original_size"] = original_size
        if output_size is not None:
            task["output_size"] = output_size
        self.set(task_id, task)


# Singleton
_task_manager: Optional[TaskManager] = None


def get_task_manager() -> TaskManager:
    global _task_manager
    if _task_manager is None:
        _task_manager = TaskManager()
    return _task_manager
