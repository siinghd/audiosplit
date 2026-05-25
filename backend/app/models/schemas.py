from enum import Enum
from typing import Optional, Dict, List, Any
from pydantic import BaseModel, Field


class TaskStatus(str, Enum):
    processing = "processing"
    completed = "completed"
    failed = "failed"
    cancelled = "cancelled"


class TaskType(str, Enum):
    stem = "stem"
    tool = "tool"


class TaskData(BaseModel):
    task_type: TaskType = TaskType.tool
    type: str = ""
    filename: str = ""
    progress: int = 0
    status: TaskStatus = TaskStatus.processing
    error: Optional[str] = None
    output_file: Optional[str] = None
    output_type: str = "video"
    original_size: Optional[int] = None
    output_size: Optional[int] = None
    created_at: Optional[str] = None
    params: Dict[str, Any] = {}
    files: Optional[Dict[str, str]] = None
    frames: Optional[List[str]] = None
    video_duration: Optional[float] = None


class TaskResponse(BaseModel):
    task_id: str
    message: str = "Processing started"


class VideoInfo(BaseModel):
    width: int = 0
    height: int = 0
    duration: float = 0
    aspect_ratio: str = "unknown"
    codec: Optional[str] = None
    bitrate: Optional[int] = None
    fps: Optional[float] = None
    audio_codec: Optional[str] = None
    audio_channels: Optional[int] = None
    audio_sample_rate: Optional[int] = None
    format_name: Optional[str] = None
    file_size: Optional[int] = None


class HealthResponse(BaseModel):
    status: str = "healthy"
    redis: bool = False
    gpu: bool = False


class MetricsResponse(BaseModel):
    disk_usage_percent: float = 0
    disk_free_gb: float = 0
    cpu_percent: float = 0
    memory_percent: float = 0
    active_tasks: int = 0
    uploads_size_mb: float = 0
    outputs_size_mb: float = 0
