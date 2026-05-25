import os
import uuid
import asyncio
import shutil
import json
import zipfile
from datetime import datetime
from pathlib import Path
from typing import Dict, Optional, List
from fastapi import FastAPI, File, UploadFile, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import subprocess
import io
from concurrent.futures import ThreadPoolExecutor, as_completed
import threading
import redis

# Thread pool for parallel operations
executor = ThreadPoolExecutor(max_workers=4)

# Set audio backend to soundfile to avoid torchcodec issues
os.environ["TORCHAUDIO_BACKEND"] = "soundfile"

# Redis connection (optional - graceful fallback to in-memory)
# Uses TLS (rediss://) - requires REDIS_PASSWORD environment variable
REDIS_URL = os.environ.get("REDIS_URL", "rediss://redis.hsingh.app:6379/0")
REDIS_PASSWORD = os.environ.get("REDIS_PASSWORD", None)
redis_client = None

if REDIS_PASSWORD:
    try:
        redis_client = redis.from_url(
            REDIS_URL,
            password=REDIS_PASSWORD,
            decode_responses=True,
            socket_connect_timeout=5,
            socket_timeout=5
        )
        # Test connection
        redis_client.ping()
        print(f"Redis connected: {REDIS_URL}")
    except Exception as e:
        print(f"Redis connection failed, using in-memory storage: {e}")
        redis_client = None
else:
    print("REDIS_PASSWORD not set, using in-memory storage (set REDIS_PASSWORD env var to enable Redis)")

# Task key prefixes
STEM_TASK_PREFIX = "audiosplit:stem:"
TOOL_TASK_PREFIX = "audiosplit:tool:"
TASK_EXPIRY = 300  # 5 minutes

# In-memory storage (fallback or primary if Redis unavailable)
stem_tasks: Dict[str, dict] = {}
tool_tasks_mem: Dict[str, dict] = {}


def get_stem_task(task_id: str) -> Optional[dict]:
    """Get stem separation task from Redis or memory"""
    if redis_client:
        try:
            data = redis_client.get(f"{STEM_TASK_PREFIX}{task_id}")
            if data:
                return json.loads(data)
        except Exception as e:
            print(f"Redis get error: {e}")
    return stem_tasks.get(task_id)


def set_stem_task(task_id: str, data: dict):
    """Save stem separation task to Redis and memory"""
    stem_tasks[task_id] = data
    if redis_client:
        try:
            redis_client.setex(f"{STEM_TASK_PREFIX}{task_id}", TASK_EXPIRY, json.dumps(data))
        except Exception as e:
            print(f"Redis set error: {e}")


def get_tool_task(task_id: str) -> Optional[dict]:
    """Get tool task from Redis or memory"""
    if redis_client:
        try:
            data = redis_client.get(f"{TOOL_TASK_PREFIX}{task_id}")
            if data:
                return json.loads(data)
        except Exception as e:
            print(f"Redis get error: {e}")
    return tool_tasks_mem.get(task_id)


def set_tool_task(task_id: str, data: dict):
    """Save tool task to Redis and memory"""
    # Add created_at timestamp if not present
    if "created_at" not in data:
        data["created_at"] = datetime.now().isoformat()
    tool_tasks_mem[task_id] = data
    if redis_client:
        try:
            redis_client.setex(f"{TOOL_TASK_PREFIX}{task_id}", TASK_EXPIRY, json.dumps(data))
        except Exception as e:
            print(f"Redis set error: {e}")


def get_all_tool_tasks() -> Dict[str, dict]:
    """Get all tool tasks from Redis or memory, filtering out expired ones"""
    now = datetime.now()
    max_age_seconds = TASK_EXPIRY

    if redis_client:
        try:
            result = {}
            keys = redis_client.keys(f"{TOOL_TASK_PREFIX}*")
            for key in keys:
                task_id = key.replace(TOOL_TASK_PREFIX, "")
                data = redis_client.get(key)
                if data:
                    result[task_id] = json.loads(data)
            return result
        except Exception as e:
            print(f"Redis keys error: {e}")

    # For in-memory storage, filter out old tasks
    expired_ids = []
    for task_id, task in tool_tasks_mem.items():
        if "created_at" in task:
            try:
                created = datetime.fromisoformat(task["created_at"])
                if (now - created).total_seconds() > max_age_seconds:
                    expired_ids.append(task_id)
            except:
                pass

    # Remove expired tasks
    for task_id in expired_ids:
        del tool_tasks_mem[task_id]

    return tool_tasks_mem

# Directories
UPLOAD_DIR = Path("uploads")
OUTPUT_DIR = Path("outputs")
UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print("🎬 Audio Splitter API starting up...")
    # Check if ffmpeg is available
    try:
        subprocess.run(["ffmpeg", "-version"], capture_output=True, check=True)
        print("✅ FFmpeg found")
    except:
        print("⚠️  FFmpeg not found - installing...")
        subprocess.run(["apt", "install", "-y", "ffmpeg"], check=False)

    yield
    # Shutdown
    print("👋 Audio Splitter API shutting down...")

app = FastAPI(title="Audio Splitter API", lifespan=lifespan)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def update_task_progress(task_id: str, progress: int, status: str, error: Optional[str] = None, files: Optional[dict] = None, frames: Optional[List[str]] = None, video_duration: Optional[float] = None):
    """Update task progress in Redis"""
    data = {
        "progress": progress,
        "status": status,
        "error": error,
        "files": files,
        "frames": frames,
        "video_duration": video_duration
    }
    set_stem_task(task_id, data)


def get_video_duration(video_path: Path) -> float:
    """Get video duration in seconds using ffprobe"""
    cmd = [
        "ffprobe", "-v", "quiet", "-print_format", "json",
        "-show_format", str(video_path)
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode == 0:
        data = json.loads(result.stdout)
        return float(data.get("format", {}).get("duration", 0))
    return 0


def extract_frames(video_path: Path, output_dir: Path, max_duration: float = 60, interval_ms: int = 500) -> List[str]:
    """Extract frames at specified interval using a single optimized FFmpeg command"""
    duration = get_video_duration(video_path)

    if duration <= 0 or duration > max_duration:
        return []

    frames_dir = output_dir / "frames"
    frames_dir.mkdir(exist_ok=True)

    # Calculate fps from interval (500ms = 2 fps)
    fps = 1000 / interval_ms

    # Use select filter to get frames at exact intervals including the last one
    # This ensures we don't miss any frames at the end
    interval_sec = interval_ms / 1000.0

    # Single FFmpeg command with select filter for precise frame extraction
    # The select filter picks frames at exact timestamps: 0, 0.5, 1.0, etc.
    # We also add the last frame explicitly using the 'eof' action
    cmd = [
        "ffmpeg", "-i", str(video_path),
        "-vf", f"fps={fps}:round=up",  # round=up ensures we get frames at boundaries
        "-vsync", "vfr",  # Variable frame rate to not drop frames
        "-q:v", "2",
        str(frames_dir / "frame_%04d.jpg"), "-y"
    ]

    subprocess.run(cmd, capture_output=True)

    # Also extract the very last frame to ensure we don't miss it
    last_frame_path = frames_dir / "frame_last.jpg"
    cmd_last = [
        "ffmpeg", "-sseof", "-0.1", "-i", str(video_path),
        "-vframes", "1", "-q:v", "2",
        str(last_frame_path), "-y"
    ]
    subprocess.run(cmd_last, capture_output=True)

    # Collect all generated frames and sort them
    frames = sorted([str(f) for f in frames_dir.glob("frame_*.jpg")])

    # Rename last frame to proper sequence number if it exists
    if last_frame_path.exists() and frames:
        # Get the highest frame number and add 1
        last_num = len(frames)
        new_last_path = frames_dir / f"frame_{last_num + 1:04d}.jpg"
        # Only keep if it's actually different from the previous frame
        if not new_last_path.exists():
            last_frame_path.rename(new_last_path)
            frames.append(str(new_last_path))

    return sorted(frames)


def run_ffmpeg(cmd: List[str]) -> bool:
    """Run an FFmpeg command and return success status"""
    result = subprocess.run(cmd, capture_output=True)
    return result.returncode == 0

def extract_audio_from_video(video_path: Path, audio_path: Path) -> bool:
    """Extract audio from video file"""
    cmd = [
        "ffmpeg", "-i", str(video_path),
        "-vn", "-acodec", "pcm_s16le",
        "-ar", "44100", "-ac", "2",
        str(audio_path), "-y"
    ]
    return run_ffmpeg(cmd)


def convert_to_mp3(wav_file: Path, mp3_file: Path) -> bool:
    """Convert WAV to MP3"""
    cmd = [
        "ffmpeg", "-i", str(wav_file),
        "-codec:a", "libmp3lame", "-qscale:a", "2",
        str(mp3_file), "-y"
    ]
    return run_ffmpeg(cmd)


def create_video_with_audio(video_path: Path, audio_path: Path, output_path: Path) -> bool:
    """Create video with replaced audio track"""
    cmd = [
        "ffmpeg", "-i", str(video_path),
        "-i", str(audio_path),
        "-c:v", "copy", "-map", "0:v:0", "-map", "1:a:0",
        "-shortest", str(output_path), "-y"
    ]
    return run_ffmpeg(cmd)


def create_silent_video(video_path: Path, output_path: Path) -> bool:
    """Create video with no audio"""
    cmd = [
        "ffmpeg", "-i", str(video_path),
        "-c", "copy", "-an",
        str(output_path), "-y"
    ]
    return run_ffmpeg(cmd)


def mix_audio_tracks(input_files: List[Path], output_path: Path) -> bool:
    """Mix multiple audio tracks together"""
    cmd = ["ffmpeg"]
    for f in input_files:
        cmd.extend(["-i", str(f)])
    cmd.extend([
        "-filter_complex", f"[0:a][1:a][2:a]amix=inputs={len(input_files)}:duration=longest",
        str(output_path), "-y"
    ])
    return run_ffmpeg(cmd)


async def process_video(task_id: str, video_path: Path):
    """Process video to separate audio tracks - OPTIMIZED with parallel operations"""
    try:
        output_dir = OUTPUT_DIR / task_id
        output_dir.mkdir(exist_ok=True)

        # Get video duration first
        video_duration = get_video_duration(video_path)
        update_task_progress(task_id, 5, "processing", video_duration=video_duration)

        # PHASE 1: Extract frames and audio in PARALLEL
        audio_path = output_dir / "audio.wav"
        frames = []

        # Submit parallel tasks
        futures = {}
        futures['audio'] = executor.submit(extract_audio_from_video, video_path, audio_path)

        if video_duration > 0 and video_duration <= 60:
            futures['frames'] = executor.submit(extract_frames, video_path, output_dir)

        # Wait for audio extraction (required for next step)
        if not futures['audio'].result():
            raise Exception("FFmpeg audio extraction failed")

        # Get frames if they were extracted
        if 'frames' in futures:
            frames = futures['frames'].result()

        update_task_progress(task_id, 15, "processing", video_duration=video_duration)

        # PHASE 2: Run Demucs (main bottleneck - can't parallelize)
        demucs_output = output_dir / "separated"
        env = os.environ.copy()
        env["TORCHAUDIO_BACKEND"] = "soundfile"

        # Check if CUDA is available for GPU acceleration
        try:
            import torch
            device_flag = ["-d", "cuda"] if torch.cuda.is_available() else []
        except:
            device_flag = []

        cmd = [
            "python", "-m", "demucs",
            "--name", "htdemucs_ft",
            *device_flag,
            "-o", str(demucs_output),
            str(audio_path)
        ]

        result = subprocess.run(cmd, capture_output=True, text=True, env=env)
        if result.returncode != 0:
            raise Exception(f"Demucs separation failed: {result.stderr}")

        update_task_progress(task_id, 60, "processing", video_duration=video_duration)

        # Locate separated files
        separated_dir = demucs_output / "htdemucs_ft" / "audio"
        vocals_file = separated_dir / "vocals.wav"
        bass_file = separated_dir / "bass.wav"
        drums_file = separated_dir / "drums.wav"
        other_file = separated_dir / "other.wav"

        if not vocals_file.exists():
            raise Exception("Demucs output files not found")

        # PHASE 3: Create instrumental mix (needed for video_no_vocals)
        no_vocals_file = output_dir / "no_vocals.wav"
        if not mix_audio_tracks([bass_file, drums_file, other_file], no_vocals_file):
            raise Exception("Failed to create instrumental mix")

        update_task_progress(task_id, 70, "processing", video_duration=video_duration)

        # PHASE 4: Run ALL remaining operations in PARALLEL
        video_no_vocals = output_dir / "video_no_vocals.mp4"
        video_no_audio = output_dir / "video_no_audio.mp4"
        original_video = output_dir / "original.mp4"
        vocals_mp3 = output_dir / "vocals.mp3"
        instrumental_mp3 = output_dir / "instrumental.mp3"
        bass_mp3 = output_dir / "bass.mp3"
        drums_mp3 = output_dir / "drums.mp3"
        other_mp3 = output_dir / "other.mp3"

        # Submit all parallel tasks
        parallel_tasks = [
            executor.submit(create_video_with_audio, video_path, no_vocals_file, video_no_vocals),
            executor.submit(create_silent_video, video_path, video_no_audio),
            executor.submit(shutil.copy, video_path, original_video),
            executor.submit(convert_to_mp3, vocals_file, vocals_mp3),
            executor.submit(convert_to_mp3, no_vocals_file, instrumental_mp3),
            executor.submit(convert_to_mp3, bass_file, bass_mp3),
            executor.submit(convert_to_mp3, drums_file, drums_mp3),
            executor.submit(convert_to_mp3, other_file, other_mp3),
        ]

        # Wait for all to complete
        for future in as_completed(parallel_tasks):
            future.result()  # Raises exception if task failed

        update_task_progress(
            task_id, 100, "completed",
            files={
                "no_vocals": str(video_no_vocals),
                "vocals_only": str(vocals_mp3),
                "no_audio": str(video_no_audio),
                "instrumental": str(instrumental_mp3),
                "bass": str(bass_mp3),
                "drums": str(drums_mp3),
                "other": str(other_mp3),
                "original": str(original_video)
            },
            frames=frames,
            video_duration=video_duration
        )

    except Exception as e:
        update_task_progress(task_id, 0, "failed", error=str(e))
        raise

@app.get("/")
async def root():
    return {"message": "Audio Splitter API - Manga Edition 斬", "status": "ready"}

@app.post("/api/upload")
async def upload_video(background_tasks: BackgroundTasks, video: UploadFile = File(...)):
    """Upload a video file and start processing"""

    # Validate file
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    # Create task
    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"

    # Save uploaded file
    try:
        with open(video_path, "wb") as buffer:
            shutil.copyfileobj(video.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")

    # Initialize task
    update_task_progress(task_id, 0, "processing")

    # Start processing in background
    background_tasks.add_task(process_video, task_id, video_path)

    return {"task_id": task_id, "message": "Processing started"}


def process_stem_separation(task_id: str, audio_path: Path, stems: int):
    """Process audio file for stem separation (runs in background thread)"""
    try:
        output_dir = OUTPUT_DIR / task_id
        output_dir.mkdir(exist_ok=True)

        # Update progress
        set_stem_task(task_id, {"status": "processing", "progress": 10})

        # Choose demucs model based on stem count
        # htdemucs_ft: 4 stems (vocals, drums, bass, other)
        # htdemucs_6s: 6 stems (adds piano, guitar)
        if stems == 5:
            model = "htdemucs_6s"
        else:
            model = "htdemucs_ft"

        demucs_output = output_dir / "separated"
        env = os.environ.copy()
        env["TORCHAUDIO_BACKEND"] = "soundfile"

        # Check for GPU
        try:
            import torch
            device_flag = ["-d", "cuda"] if torch.cuda.is_available() else []
        except:
            device_flag = []

        cmd = [
            "python", "-m", "demucs",
            "--name", model,
            *device_flag,
            "-o", str(demucs_output),
            str(audio_path)
        ]

        set_stem_task(task_id, {"status": "processing", "progress": 20})

        result = subprocess.run(cmd, capture_output=True, text=True, env=env)
        if result.returncode != 0:
            raise Exception(f"Demucs separation failed: {result.stderr}")

        set_stem_task(task_id, {"status": "processing", "progress": 70})

        # Get the stem name from input file
        stem_name = audio_path.stem
        separated_dir = demucs_output / model / stem_name

        # Build files dict based on stem count
        files = {}

        vocals_file = separated_dir / "vocals.wav"
        if vocals_file.exists():
            vocals_mp3 = output_dir / "vocals.mp3"
            convert_to_mp3(vocals_file, vocals_mp3)
            files["vocals"] = str(vocals_mp3)

        if stems == 2:
            # Create instrumental by mixing non-vocal stems
            bass_file = separated_dir / "bass.wav"
            drums_file = separated_dir / "drums.wav"
            other_file = separated_dir / "other.wav"
            instrumental_wav = output_dir / "instrumental.wav"

            if bass_file.exists() and drums_file.exists() and other_file.exists():
                mix_audio_tracks([bass_file, drums_file, other_file], instrumental_wav)
                instrumental_mp3 = output_dir / "instrumental.mp3"
                convert_to_mp3(instrumental_wav, instrumental_mp3)
                files["instrumental"] = str(instrumental_mp3)
        else:
            # 4 or 5 stems - output individual tracks
            for stem in ["drums", "bass", "other"]:
                stem_file = separated_dir / f"{stem}.wav"
                if stem_file.exists():
                    stem_mp3 = output_dir / f"{stem}.mp3"
                    convert_to_mp3(stem_file, stem_mp3)
                    files[stem] = str(stem_mp3)

            if stems == 5:
                # Add piano for 5 stems
                piano_file = separated_dir / "piano.wav"
                if piano_file.exists():
                    piano_mp3 = output_dir / "piano.mp3"
                    convert_to_mp3(piano_file, piano_mp3)
                    files["piano"] = str(piano_mp3)

        set_stem_task(task_id, {
            "status": "completed",
            "progress": 100,
            "files": files
        })

    except Exception as e:
        set_stem_task(task_id, {
            "status": "failed",
            "progress": 0,
            "error": str(e)
        })


@app.post("/api/split")
async def split_audio(
    background_tasks: BackgroundTasks,
    audio: UploadFile = File(...),
    stems: int = 2
):
    """Split audio into stems using Demucs"""

    # Validate stems parameter
    if stems not in [2, 4, 5]:
        raise HTTPException(status_code=400, detail="Stems must be 2, 4, or 5")

    # Accept audio and video files
    content_type = audio.content_type or ""
    if not (content_type.startswith("audio/") or content_type.startswith("video/")):
        raise HTTPException(status_code=400, detail="File must be audio or video")

    # Create task
    task_id = str(uuid.uuid4())

    # Determine file extension
    original_ext = Path(audio.filename).suffix if audio.filename else ".wav"
    audio_path = UPLOAD_DIR / f"{task_id}{original_ext}"

    # Save uploaded file
    try:
        with open(audio_path, "wb") as buffer:
            shutil.copyfileobj(audio.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")

    # If it's a video, extract audio first
    if content_type.startswith("video/"):
        wav_path = UPLOAD_DIR / f"{task_id}.wav"
        if not extract_audio_from_video(audio_path, wav_path):
            raise HTTPException(status_code=500, detail="Failed to extract audio from video")
        audio_path.unlink()  # Remove original video
        audio_path = wav_path

    # Initialize task
    set_stem_task(task_id, {"status": "processing", "progress": 0})

    # Start processing in background
    background_tasks.add_task(process_stem_separation, task_id, audio_path, stems)

    return {"task_id": task_id, "message": "Stem separation started"}


@app.get("/api/progress/{task_id}")
async def get_progress(task_id: str):
    """Get progress of a task"""
    task = get_stem_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    return task

@app.get("/api/download/{task_id}/{file_type}")
async def download_file(task_id: str, file_type: str):
    """Download a processed file"""
    task = get_stem_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    if task["status"] != "completed":
        raise HTTPException(status_code=400, detail="Task not completed yet")

    if not task.get("files") or file_type not in task["files"]:
        raise HTTPException(status_code=404, detail="File type not found")

    file_path = Path(task["files"][file_type])

    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    # Determine media type
    media_type = "video/mp4" if file_type in ["no_vocals", "no_audio", "original"] else "audio/mpeg"

    return FileResponse(
        path=file_path,
        media_type=media_type,
        filename=file_path.name
    )

@app.get("/api/frames/{task_id}/{frame_index}")
async def get_frame(task_id: str, frame_index: int):
    """Get a specific frame by index"""
    task = get_stem_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    if task["status"] != "completed":
        raise HTTPException(status_code=400, detail="Task not completed yet")

    frames = task.get("frames", [])
    if not frames or frame_index < 0 or frame_index >= len(frames):
        raise HTTPException(status_code=404, detail="Frame not found")

    frame_path = Path(frames[frame_index])
    if not frame_path.exists():
        raise HTTPException(status_code=404, detail="Frame file not found")

    return FileResponse(
        path=frame_path,
        media_type="image/jpeg",
        filename=frame_path.name
    )


@app.get("/api/frames/{task_id}/all")
async def download_all_frames(task_id: str):
    """Download all frames as a zip file"""
    task = get_stem_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    if task["status"] != "completed":
        raise HTTPException(status_code=400, detail="Task not completed yet")

    frames = task.get("frames", [])
    if not frames:
        raise HTTPException(status_code=404, detail="No frames available")

    # Create zip in memory
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
        for frame_path in frames:
            path = Path(frame_path)
            if path.exists():
                zip_file.write(path, path.name)

    zip_buffer.seek(0)

    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename=frames_{task_id}.zip"}
    )


@app.get("/health")
async def health():
    return {"status": "healthy"}


@app.get("/api/stem-tasks")
async def list_stem_tasks():
    """Get all stem separation tasks"""
    if redis_client:
        try:
            result = {}
            keys = redis_client.keys(f"{STEM_TASK_PREFIX}*")
            for key in keys:
                task_id = key.replace(STEM_TASK_PREFIX, "")
                data = redis_client.get(key)
                if data:
                    result[task_id] = json.loads(data)
            return result
        except Exception as e:
            print(f"Redis keys error: {e}")
    return stem_tasks


# ==================== VIDEO TOOLS ENDPOINTS ====================

def get_video_dimensions(video_path: Path) -> tuple:
    """Get video width and height using ffprobe"""
    cmd = [
        "ffprobe", "-v", "quiet", "-print_format", "json",
        "-show_streams", "-select_streams", "v:0", str(video_path)
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode == 0:
        data = json.loads(result.stdout)
        streams = data.get("streams", [])
        if streams:
            return streams[0].get("width", 0), streams[0].get("height", 0)
    return 0, 0


def update_tool_task_progress(task_id: str, progress: int, status: str, error: Optional[str] = None,
                              output_file: Optional[str] = None, output_type: str = "video",
                              original_size: Optional[int] = None, output_size: Optional[int] = None):
    """Update tool task progress in Redis"""
    task = get_tool_task(task_id)
    if task:
        task.update({
            "progress": progress,
            "status": status,
            "error": error,
            "output_file": output_file,
            "output_type": output_type
        })
        if original_size is not None:
            task["original_size"] = original_size
        if output_size is not None:
            task["output_size"] = output_size
        set_tool_task(task_id, task)


# ---- Background processing functions for tools ----

def process_aspect_ratio(task_id: str, video_path: Path, output_path: Path,
                         target_ratio: str, mode: str):
    """Background task for aspect ratio change"""
    try:
        update_tool_task_progress(task_id, 10, "processing")

        # Parse target ratio
        ratio_parts = target_ratio.split(":")
        target_w_ratio = int(ratio_parts[0])
        target_h_ratio = int(ratio_parts[1])

        # Get current dimensions
        width, height = get_video_dimensions(video_path)
        if width == 0 or height == 0:
            raise Exception("Could not read video dimensions")

        update_tool_task_progress(task_id, 30, "processing")

        # Calculate new dimensions
        current_ratio = width / height
        target_ratio_val = target_w_ratio / target_h_ratio

        if mode == "crop":
            if current_ratio > target_ratio_val:
                new_width = int(height * target_ratio_val)
                new_height = height
                x_offset = (width - new_width) // 2
                y_offset = 0
            else:
                new_width = width
                new_height = int(width / target_ratio_val)
                x_offset = 0
                y_offset = (height - new_height) // 2
            new_width = new_width - (new_width % 2)
            new_height = new_height - (new_height % 2)
            filter_str = f"crop={new_width}:{new_height}:{x_offset}:{y_offset}"
        else:
            if current_ratio > target_ratio_val:
                new_width = width
                new_height = int(width / target_ratio_val)
            else:
                new_width = int(height * target_ratio_val)
                new_height = height
            new_width = new_width - (new_width % 2)
            new_height = new_height - (new_height % 2)
            filter_str = f"pad={new_width}:{new_height}:(ow-iw)/2:(oh-ih)/2:black"

        update_tool_task_progress(task_id, 50, "processing")

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", filter_str,
            "-c:v", "libx264", "-preset", "fast", "-crf", "18",
            "-c:a", "copy",
            str(output_path), "-y"
        ]

        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")

        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path))

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


def process_compress_video(task_id: str, video_path: Path, output_path: Path, crf: int = 23):
    """Background task for video compression with adjustable quality"""
    try:
        # Get original file size
        original_size = video_path.stat().st_size
        update_tool_task_progress(task_id, 20, "processing", original_size=original_size)

        # Use slower preset for better compression at given CRF
        preset = "slow" if crf > 0 else "veryslow"

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-c:v", "libx264", "-preset", preset, "-crf", str(crf),
            "-c:a", "aac", "-b:a", "128k",
            str(output_path), "-y"
        ]

        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")

        # Get output file size
        output_size = output_path.stat().st_size
        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path),
                                  original_size=original_size, output_size=output_size)

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


def process_compress_image(task_id: str, input_path: Path, output_path: Path, ext: str, quality: int = 80):
    """Background task for image compression with adjustable quality"""
    try:
        # Get original file size
        original_size = input_path.stat().st_size
        update_tool_task_progress(task_id, 20, "processing", original_size=original_size)

        # For PNG, convert to JPEG for better compression (PNG doesn't have quality param)
        if ext in ['.png']:
            # Convert PNG to JPEG for compression (PNG is lossless, can't quality-compress)
            output_path = output_path.with_suffix('.jpg')
            # FFmpeg quality for JPEG: 2-31, where 2 is best. Map 100->2, 1->31
            q_value = max(2, min(31, int(31 - (quality / 100) * 29)))
            cmd = [
                "ffmpeg", "-i", str(input_path),
                "-q:v", str(q_value),
                str(output_path), "-y"
            ]
        elif ext in ['.jpg', '.jpeg']:
            # FFmpeg quality for JPEG: 2-31, where 2 is best
            q_value = max(2, min(31, int(31 - (quality / 100) * 29)))
            cmd = [
                "ffmpeg", "-i", str(input_path),
                "-q:v", str(q_value),
                str(output_path), "-y"
            ]
        elif ext in ['.webp']:
            # WebP quality: 0-100
            cmd = [
                "ffmpeg", "-i", str(input_path),
                "-quality", str(quality),
                "-compression_level", "6",
                str(output_path), "-y"
            ]
        else:
            # Convert unknown formats to JPEG
            output_path = output_path.with_suffix('.jpg')
            q_value = max(2, min(31, int(31 - (quality / 100) * 29)))
            cmd = [
                "ffmpeg", "-i", str(input_path),
                "-q:v", str(q_value),
                str(output_path), "-y"
            ]

        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")

        # Get output file size
        output_size = output_path.stat().st_size
        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path), output_type="image",
                                  original_size=original_size, output_size=output_size)

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


def process_trim_video(task_id: str, video_path: Path, output_path: Path,
                       start_time: str, end_time: str):
    """Background task for video trimming"""
    try:
        update_tool_task_progress(task_id, 20, "processing")

        # Calculate duration from start and end times
        duration = float(end_time) - float(start_time)

        cmd = [
            "ffmpeg",
            "-ss", start_time,
            "-i", str(video_path),
            "-t", str(duration),  # Use -t (duration) instead of -to (timestamp)
            "-c", "copy",
            "-avoid_negative_ts", "make_zero",
            str(output_path), "-y"
        ]

        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")

        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path))

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


def process_crop_video(task_id: str, video_path: Path, output_path: Path,
                       x: int, y: int, width: int, height: int):
    """Background task for video cropping"""
    try:
        update_tool_task_progress(task_id, 20, "processing")

        # If dimensions not specified, get video dimensions
        if width == 0 or height == 0:
            vid_w, vid_h = get_video_dimensions(video_path)
            if width == 0:
                width = vid_w - x
            if height == 0:
                height = vid_h - y

        width = width - (width % 2)
        height = height - (height % 2)

        update_tool_task_progress(task_id, 50, "processing")

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", f"crop={width}:{height}:{x}:{y}",
            "-c:v", "libx264", "-preset", "fast", "-crf", "18",
            "-c:a", "copy",
            str(output_path), "-y"
        ]

        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")

        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path))

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


def process_video_to_gif(task_id: str, video_path: Path, output_path: Path,
                         fps: int = 10, width: int = 480):
    """Background task for video to GIF conversion"""
    try:
        update_tool_task_progress(task_id, 20, "processing")

        # Two-pass GIF creation for better quality
        # First create palette
        palette_path = output_path.parent / "palette.png"

        cmd_palette = [
            "ffmpeg", "-i", str(video_path),
            "-vf", f"fps={fps},scale={width}:-1:flags=lanczos,palettegen=stats_mode=diff",
            str(palette_path), "-y"
        ]

        result = subprocess.run(cmd_palette, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg palette error: {result.stderr}")

        update_tool_task_progress(task_id, 50, "processing")

        # Then create GIF using palette
        cmd_gif = [
            "ffmpeg", "-i", str(video_path), "-i", str(palette_path),
            "-lavfi", f"fps={fps},scale={width}:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle",
            str(output_path), "-y"
        ]

        result = subprocess.run(cmd_gif, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg GIF error: {result.stderr}")

        # Cleanup palette
        palette_path.unlink(missing_ok=True)

        output_size = output_path.stat().st_size
        original_size = video_path.stat().st_size
        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path),
                                  output_type="image", original_size=original_size, output_size=output_size)

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


def process_extract_audio(task_id: str, video_path: Path, output_path: Path,
                          format: str = "mp3", bitrate: str = "192k"):
    """Background task for audio extraction"""
    try:
        update_tool_task_progress(task_id, 20, "processing")

        if format == "mp3":
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-vn", "-acodec", "libmp3lame", "-b:a", bitrate,
                str(output_path), "-y"
            ]
        elif format == "wav":
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-vn", "-acodec", "pcm_s16le", "-ar", "44100", "-ac", "2",
                str(output_path), "-y"
            ]
        elif format == "aac":
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-vn", "-acodec", "aac", "-b:a", bitrate,
                str(output_path), "-y"
            ]
        elif format == "flac":
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-vn", "-acodec", "flac",
                str(output_path), "-y"
            ]
        else:
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-vn", "-acodec", "libmp3lame", "-b:a", bitrate,
                str(output_path), "-y"
            ]

        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")

        output_size = output_path.stat().st_size
        original_size = video_path.stat().st_size
        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path),
                                  output_type="audio", original_size=original_size, output_size=output_size)

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


def process_rotate_video(task_id: str, video_path: Path, output_path: Path,
                         rotation: str = "90"):
    """Background task for video rotation"""
    try:
        update_tool_task_progress(task_id, 20, "processing")

        # Transpose values: 0=90CounterCW+Flip, 1=90Clockwise, 2=90CounterCW, 3=90CW+Flip
        if rotation == "90":
            transpose_val = "transpose=1"  # 90 clockwise
        elif rotation == "180":
            transpose_val = "transpose=1,transpose=1"  # 180
        elif rotation == "270":
            transpose_val = "transpose=2"  # 90 counter-clockwise
        else:
            transpose_val = "transpose=1"

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", transpose_val,
            "-c:v", "libx264", "-preset", "fast", "-crf", "18",
            "-c:a", "copy",
            str(output_path), "-y"
        ]

        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")

        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path))

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


def process_video_speed(task_id: str, video_path: Path, output_path: Path,
                        speed: float = 2.0):
    """Background task for video speed change"""
    try:
        update_tool_task_progress(task_id, 20, "processing")

        # Video: setpts=PTS/speed (speed up = divide, slow down = multiply)
        # Audio: atempo supports 0.5-2.0, chain for wider range
        video_filter = f"setpts=PTS/{speed}"

        # For audio, chain atempo filters for speeds outside 0.5-2.0 range
        if speed <= 0.5:
            audio_filter = f"atempo=0.5,atempo={speed/0.5}"
        elif speed >= 2.0:
            audio_filter = f"atempo=2.0,atempo={speed/2.0}"
        else:
            audio_filter = f"atempo={speed}"

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", video_filter,
            "-af", audio_filter,
            "-c:v", "libx264", "-preset", "fast", "-crf", "18",
            str(output_path), "-y"
        ]

        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")

        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path))

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


def process_convert_format(task_id: str, video_path: Path, output_path: Path,
                           target_format: str = "mp4"):
    """Background task for video format conversion"""
    try:
        original_size = video_path.stat().st_size
        update_tool_task_progress(task_id, 20, "processing", original_size=original_size)

        # Format-specific encoding settings
        if target_format == "mp4":
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                "-c:a", "aac", "-b:a", "192k",
                str(output_path), "-y"
            ]
        elif target_format == "webm":
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0",
                "-c:a", "libopus", "-b:a", "128k",
                str(output_path), "-y"
            ]
        elif target_format == "mov":
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                "-c:a", "aac", "-b:a", "192k",
                "-movflags", "+faststart",
                str(output_path), "-y"
            ]
        elif target_format == "avi":
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-c:v", "libxvid", "-q:v", "4",
                "-c:a", "libmp3lame", "-b:a", "192k",
                str(output_path), "-y"
            ]
        elif target_format == "mkv":
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                "-c:a", "copy",
                str(output_path), "-y"
            ]
        else:
            # Default to MP4
            cmd = [
                "ffmpeg", "-i", str(video_path),
                "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                "-c:a", "aac", "-b:a", "192k",
                str(output_path), "-y"
            ]

        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")

        output_size = output_path.stat().st_size
        update_tool_task_progress(task_id, 100, "completed", output_file=str(output_path),
                                  original_size=original_size, output_size=output_size)

    except Exception as e:
        update_tool_task_progress(task_id, 0, "failed", error=str(e))


# ---- API Endpoints ----

@app.post("/api/tools/aspect-ratio")
async def change_aspect_ratio(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    target_ratio: str = "9:16",
    mode: str = "crop"
):
    """Change video aspect ratio using crop or pad mode (async)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"aspect_{target_ratio.replace(':', 'x')}_{mode}.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    # Initialize task in Redis
    set_tool_task(task_id, {
        "type": "aspect-ratio",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "params": {"target_ratio": target_ratio, "mode": mode}
    })

    # Start background processing
    background_tasks.add_task(process_aspect_ratio, task_id, video_path, output_path, target_ratio, mode)

    return {"task_id": task_id, "message": "Processing started"}


@app.post("/api/tools/compress-video")
async def compress_video_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    crf: int = 23  # CRF scale: 0=lossless, 23=default, 51=worst
):
    """Compress video with adjustable quality (async)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    # Clamp CRF to valid range
    crf = max(0, min(51, crf))

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "compressed.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    set_tool_task(task_id, {
        "type": "compress-video",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "params": {"crf": crf}
    })

    background_tasks.add_task(process_compress_video, task_id, video_path, output_path, crf)

    return {"task_id": task_id, "message": "Processing started"}


@app.post("/api/tools/compress-image")
async def compress_image_endpoint(
    background_tasks: BackgroundTasks,
    image: UploadFile = File(...),
    quality: int = 80  # Quality 1-100 (higher = better quality, larger file)
):
    """Compress image with adjustable quality (async)"""
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    # Clamp quality to valid range
    quality = max(1, min(100, quality))

    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{image.filename}"
    ext = Path(image.filename).suffix.lower()

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(image.file, buffer)

    if ext in ['.png']:
        output_path = OUTPUT_DIR / task_id / "compressed.png"
    elif ext in ['.jpg', '.jpeg']:
        output_path = OUTPUT_DIR / task_id / "compressed.jpg"
    elif ext in ['.webp']:
        output_path = OUTPUT_DIR / task_id / "compressed.webp"
    else:
        output_path = OUTPUT_DIR / task_id / "compressed.jpg"  # Convert unknown formats to JPEG

    set_tool_task(task_id, {
        "type": "compress-image",
        "filename": image.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "image",
        "params": {"quality": quality}
    })

    background_tasks.add_task(process_compress_image, task_id, input_path, output_path, ext, quality)

    return {"task_id": task_id, "message": "Processing started"}


@app.post("/api/tools/trim-video")
async def trim_video_lossless(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    start_time: str = "0",
    end_time: str = "10"
):
    """Trim video losslessly (async)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"trimmed.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    set_tool_task(task_id, {
        "type": "trim-video",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "params": {"start_time": start_time, "end_time": end_time}
    })

    background_tasks.add_task(process_trim_video, task_id, video_path, output_path, start_time, end_time)

    return {"task_id": task_id, "message": "Processing started"}


@app.post("/api/tools/crop-video")
async def crop_video(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    x: int = 0,
    y: int = 0,
    width: int = 0,
    height: int = 0
):
    """Crop video to specified dimensions (async)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"cropped.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    set_tool_task(task_id, {
        "type": "crop-video",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "params": {"x": x, "y": y, "width": width, "height": height}
    })

    background_tasks.add_task(process_crop_video, task_id, video_path, output_path, x, y, width, height)

    return {"task_id": task_id, "message": "Processing started"}


@app.get("/api/tools/progress/{task_id}")
async def get_tool_progress(task_id: str):
    """Get progress of a tool task"""
    task = get_tool_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@app.get("/api/tools/download/{task_id}")
async def download_tool_result(task_id: str):
    """Download the result of a completed tool task"""
    task = get_tool_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task["status"] != "completed":
        raise HTTPException(status_code=400, detail="Task not completed")

    if not task.get("output_file"):
        raise HTTPException(status_code=404, detail="Output file not found")

    file_path = Path(task["output_file"])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    media_type = "video/mp4" if task["output_type"] == "video" else "image/png"
    if file_path.suffix in [".jpg", ".jpeg"]:
        media_type = "image/jpeg"
    elif file_path.suffix == ".webp":
        media_type = "image/webp"

    return FileResponse(path=file_path, media_type=media_type, filename=file_path.name)


@app.get("/api/tools/tasks")
async def list_all_tool_tasks():
    """Get all tool tasks from Redis"""
    return get_all_tool_tasks()


@app.post("/api/tools/video-info")
async def get_video_info(video: UploadFile = File(...)):
    """Get video information (dimensions, duration, etc.)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"

    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    width, height = get_video_dimensions(video_path)
    duration = get_video_duration(video_path)

    # Cleanup
    video_path.unlink(missing_ok=True)

    return {
        "width": width,
        "height": height,
        "duration": duration,
        "aspect_ratio": f"{width}:{height}" if height > 0 else "unknown"
    }


@app.post("/api/tools/upload-temp")
async def upload_temp_video(video: UploadFile = File(...)):
    """Upload a video temporarily for editing preview"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    temp_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"temp_{temp_id}_{video.filename}"

    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    width, height = get_video_dimensions(video_path)
    duration = get_video_duration(video_path)

    return {
        "temp_id": temp_id,
        "filename": video.filename,
        "path": str(video_path),
        "width": width,
        "height": height,
        "duration": duration
    }


@app.get("/api/tools/temp-video/{temp_id}")
async def serve_temp_video(temp_id: str):
    """Serve a temporary video for preview"""
    # Find the temp file
    for f in UPLOAD_DIR.glob(f"temp_{temp_id}_*"):
        return FileResponse(path=f, media_type="video/mp4")
    raise HTTPException(status_code=404, detail="Temp video not found")


@app.post("/api/tools/process-temp/{temp_id}")
async def process_temp_video(
    temp_id: str,
    background_tasks: BackgroundTasks,
    tool_type: str = "trim",
    start_time: str = "0",
    end_time: str = "10",
    x: int = 0,
    y: int = 0,
    width: int = 0,
    height: int = 0,
    target_ratio: str = "9:16",
    mode: str = "crop"
):
    """Process a previously uploaded temp video"""
    # Find the temp file
    video_path = None
    original_filename = "video.mp4"
    for f in UPLOAD_DIR.glob(f"temp_{temp_id}_*"):
        video_path = f
        original_filename = f.name.replace(f"temp_{temp_id}_", "")
        break

    if not video_path or not video_path.exists():
        raise HTTPException(status_code=404, detail="Temp video not found")

    task_id = str(uuid.uuid4())
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)

    if tool_type == "trim":
        output_path = OUTPUT_DIR / task_id / "trimmed.mp4"
        set_tool_task(task_id, {
            "type": "trim-video",
            "filename": original_filename,
            "progress": 0,
            "status": "processing",
            "error": None,
            "output_file": None,
            "output_type": "video",
            "params": {"start_time": start_time, "end_time": end_time}
        })
        background_tasks.add_task(process_trim_video, task_id, video_path, output_path, start_time, end_time)

    elif tool_type == "crop":
        output_path = OUTPUT_DIR / task_id / "cropped.mp4"
        set_tool_task(task_id, {
            "type": "crop-video",
            "filename": original_filename,
            "progress": 0,
            "status": "processing",
            "error": None,
            "output_file": None,
            "output_type": "video",
            "params": {"x": x, "y": y, "width": width, "height": height}
        })
        background_tasks.add_task(process_crop_video, task_id, video_path, output_path, x, y, width, height)

    elif tool_type == "aspect":
        output_path = OUTPUT_DIR / task_id / f"aspect_{target_ratio.replace(':', 'x')}_{mode}.mp4"
        set_tool_task(task_id, {
            "type": "aspect-ratio",
            "filename": original_filename,
            "progress": 0,
            "status": "processing",
            "error": None,
            "output_file": None,
            "output_type": "video",
            "params": {"target_ratio": target_ratio, "mode": mode}
        })
        background_tasks.add_task(process_aspect_ratio, task_id, video_path, output_path, target_ratio, mode)

    else:
        raise HTTPException(status_code=400, detail="Invalid tool type")

    return {"task_id": task_id, "message": "Processing started"}


@app.post("/api/tools/video-to-gif")
async def video_to_gif_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    fps: int = 10,
    width: int = 480
):
    """Convert video to GIF (async)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "output.gif"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    set_tool_task(task_id, {
        "type": "video-to-gif",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "image",
        "params": {"fps": fps, "width": width}
    })

    background_tasks.add_task(process_video_to_gif, task_id, video_path, output_path, fps, width)

    return {"task_id": task_id, "message": "Processing started"}


@app.post("/api/tools/extract-audio")
async def extract_audio_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    format: str = "mp3",
    bitrate: str = "192k"
):
    """Extract audio from video (async)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"audio.{format}"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    set_tool_task(task_id, {
        "type": "extract-audio",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "audio",
        "params": {"format": format, "bitrate": bitrate}
    })

    background_tasks.add_task(process_extract_audio, task_id, video_path, output_path, format, bitrate)

    return {"task_id": task_id, "message": "Processing started"}


@app.post("/api/tools/rotate-video")
async def rotate_video_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    rotation: str = "90"
):
    """Rotate video (async)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"rotated_{rotation}.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    set_tool_task(task_id, {
        "type": "rotate-video",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "params": {"rotation": rotation}
    })

    background_tasks.add_task(process_rotate_video, task_id, video_path, output_path, rotation)

    return {"task_id": task_id, "message": "Processing started"}


@app.post("/api/tools/video-speed")
async def video_speed_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    speed: float = 2.0
):
    """Change video speed (async)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    # Clamp speed to valid range
    speed = max(0.25, min(4.0, speed))

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"speed_{speed}x.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    set_tool_task(task_id, {
        "type": "video-speed",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "params": {"speed": speed}
    })

    background_tasks.add_task(process_video_speed, task_id, video_path, output_path, speed)

    return {"task_id": task_id, "message": "Processing started"}


@app.post("/api/tools/convert-format")
async def convert_format_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    format: str = "mp4"
):
    """Convert video format (async)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    # Validate format
    valid_formats = ["mp4", "webm", "mov", "avi", "mkv"]
    if format not in valid_formats:
        format = "mp4"

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"converted.{format}"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    set_tool_task(task_id, {
        "type": "convert-format",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "params": {"format": format}
    })

    background_tasks.add_task(process_convert_format, task_id, video_path, output_path, format)

    return {"task_id": task_id, "message": "Processing started"}


@app.delete("/api/tools/cancel/{task_id}")
async def cancel_task(task_id: str):
    """Cancel/delete a task"""
    task = get_tool_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    # Remove from storage
    if redis_client:
        try:
            redis_client.delete(f"{TOOL_TASK_PREFIX}{task_id}")
        except Exception as e:
            print(f"Redis delete error: {e}")

    if task_id in tool_tasks_mem:
        del tool_tasks_mem[task_id]

    # Cleanup files
    output_dir = OUTPUT_DIR / task_id
    if output_dir.exists():
        shutil.rmtree(output_dir, ignore_errors=True)

    return {"message": "Task cancelled"}


@app.delete("/api/tools/clear-completed")
async def clear_completed_tasks():
    """Clear all completed tasks"""
    tasks = get_all_tool_tasks()
    cleared_count = 0

    for task_id, task in list(tasks.items()):
        if task.get("status") in ["completed", "failed"]:
            # Remove from storage
            if redis_client:
                try:
                    redis_client.delete(f"{TOOL_TASK_PREFIX}{task_id}")
                except Exception as e:
                    print(f"Redis delete error: {e}")

            if task_id in tool_tasks_mem:
                del tool_tasks_mem[task_id]

            # Cleanup files
            output_dir = OUTPUT_DIR / task_id
            if output_dir.exists():
                shutil.rmtree(output_dir, ignore_errors=True)

            cleared_count += 1

    return {"message": f"Cleared {cleared_count} completed tasks"}


# ============== NEW FEATURES ==============

def process_flip_video(task_id: str, video_path: Path, output_path: Path, direction: str):
    """Flip video horizontally or vertically"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        # hflip for horizontal, vflip for vertical
        flip_filter = "hflip" if direction == "horizontal" else "vflip"

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", flip_filter,
            "-c:a", "copy",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg flip failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/flip-video")
async def flip_video_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    direction: str = "horizontal"
):
    """Flip video horizontally or vertically"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    if direction not in ["horizontal", "vertical"]:
        direction = "horizontal"

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"flipped_{direction}.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "flip-video",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {"direction": direction}
    })

    background_tasks.add_task(process_flip_video, task_id, video_path, output_path, direction)
    return {"task_id": task_id, "message": "Processing started"}


def process_reverse_video(task_id: str, video_path: Path, output_path: Path):
    """Reverse video playback"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", "reverse",
            "-af", "areverse",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg reverse failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/reverse-video")
async def reverse_video_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...)
):
    """Reverse video playback"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "reversed.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "reverse-video",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {}
    })

    background_tasks.add_task(process_reverse_video, task_id, video_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


def process_watermark(task_id: str, video_path: Path, output_path: Path, text: str, position: str, font_size: int):
    """Add text watermark to video"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        # Position mappings
        positions = {
            "top-left": "x=10:y=10",
            "top-right": "x=w-tw-10:y=10",
            "bottom-left": "x=10:y=h-th-10",
            "bottom-right": "x=w-tw-10:y=h-th-10",
            "center": "x=(w-tw)/2:y=(h-th)/2"
        }
        pos = positions.get(position, positions["bottom-right"])

        # Escape text for ffmpeg
        escaped_text = text.replace("'", "'\\''").replace(":", "\\:")

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", f"drawtext=text='{escaped_text}':fontsize={font_size}:fontcolor=white:borderw=2:bordercolor=black:{pos}",
            "-c:a", "copy",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg watermark failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/watermark")
async def watermark_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    text: str = "MediaTools",
    position: str = "bottom-right",
    font_size: int = 24
):
    """Add text watermark to video"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "watermarked.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "watermark",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {"text": text, "position": position, "font_size": font_size}
    })

    background_tasks.add_task(process_watermark, task_id, video_path, output_path, text, position, font_size)
    return {"task_id": task_id, "message": "Processing started"}


def process_resize_video(task_id: str, video_path: Path, output_path: Path, width: int, height: int):
    """Resize video to specified dimensions"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        # Use -2 for automatic calculation while maintaining aspect ratio
        if width == -1:
            scale = f"scale=-2:{height}"
        elif height == -1:
            scale = f"scale={width}:-2"
        else:
            scale = f"scale={width}:{height}"

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", scale,
            "-c:a", "copy",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg resize failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/resize-video")
async def resize_video_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    width: int = 1280,
    height: int = 720
):
    """Resize video to specified dimensions"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"resized_{width}x{height}.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "resize-video",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {"width": width, "height": height}
    })

    background_tasks.add_task(process_resize_video, task_id, video_path, output_path, width, height)
    return {"task_id": task_id, "message": "Processing started"}


def process_audio_convert(task_id: str, audio_path: Path, output_path: Path, format: str, bitrate: str):
    """Convert audio format"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        cmd = ["ffmpeg", "-i", str(audio_path)]

        if format == "mp3":
            cmd.extend(["-codec:a", "libmp3lame", "-b:a", bitrate])
        elif format == "wav":
            cmd.extend(["-codec:a", "pcm_s16le"])
        elif format == "flac":
            cmd.extend(["-codec:a", "flac"])
        elif format == "aac":
            cmd.extend(["-codec:a", "aac", "-b:a", bitrate])
        elif format == "ogg":
            cmd.extend(["-codec:a", "libvorbis", "-b:a", bitrate])

        cmd.extend([str(output_path), "-y"])

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg audio convert failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if audio_path.exists():
            audio_path.unlink()


@app.post("/api/tools/convert-audio")
async def convert_audio_endpoint(
    background_tasks: BackgroundTasks,
    audio: UploadFile = File(...),
    format: str = "mp3",
    bitrate: str = "192k"
):
    """Convert audio format"""
    content_type = audio.content_type or ""
    if not content_type.startswith("audio/"):
        raise HTTPException(status_code=400, detail="File must be audio")

    valid_formats = ["mp3", "wav", "flac", "aac", "ogg"]
    if format not in valid_formats:
        format = "mp3"

    task_id = str(uuid.uuid4())
    audio_path = UPLOAD_DIR / f"{task_id}_{audio.filename}"
    output_path = OUTPUT_DIR / task_id / f"converted.{format}"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(audio_path, "wb") as buffer:
        shutil.copyfileobj(audio.file, buffer)

    original_size = audio_path.stat().st_size
    set_tool_task(task_id, {
        "type": "convert-audio",
        "filename": audio.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "audio",
        "original_size": original_size,
        "params": {"format": format, "bitrate": bitrate}
    })

    background_tasks.add_task(process_audio_convert, task_id, audio_path, output_path, format, bitrate)
    return {"task_id": task_id, "message": "Processing started"}


def process_add_audio(task_id: str, video_path: Path, audio_path: Path, output_path: Path, replace: bool):
    """Add or replace audio in video"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        if replace:
            # Replace existing audio
            cmd = [
                "ffmpeg", "-i", str(video_path), "-i", str(audio_path),
                "-c:v", "copy", "-map", "0:v:0", "-map", "1:a:0",
                "-shortest",
                str(output_path), "-y"
            ]
        else:
            # Mix with existing audio
            cmd = [
                "ffmpeg", "-i", str(video_path), "-i", str(audio_path),
                "-filter_complex", "[0:a][1:a]amix=inputs=2:duration=shortest",
                "-c:v", "copy",
                str(output_path), "-y"
            ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg add audio failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()
        if audio_path.exists():
            audio_path.unlink()


@app.post("/api/tools/add-audio")
async def add_audio_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    audio: UploadFile = File(...),
    replace: bool = True
):
    """Add or replace audio in video"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="First file must be a video")

    audio_type = audio.content_type or ""
    if not audio_type.startswith("audio/"):
        raise HTTPException(status_code=400, detail="Second file must be audio")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_video_{video.filename}"
    audio_path = UPLOAD_DIR / f"{task_id}_audio_{audio.filename}"
    output_path = OUTPUT_DIR / task_id / "with_audio.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)

    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
    with open(audio_path, "wb") as buffer:
        shutil.copyfileobj(audio.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "add-audio",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {"replace": replace}
    })

    background_tasks.add_task(process_add_audio, task_id, video_path, audio_path, output_path, replace)
    return {"task_id": task_id, "message": "Processing started"}


def process_resize_image(task_id: str, image_path: Path, output_path: Path, width: int, height: int):
    """Resize image to specified dimensions"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        # Use -1 for auto dimension
        if width == -1:
            scale = f"scale=-1:{height}"
        elif height == -1:
            scale = f"scale={width}:-1"
        else:
            scale = f"scale={width}:{height}"

        cmd = [
            "ffmpeg", "-i", str(image_path),
            "-vf", scale,
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg resize image failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if image_path.exists():
            image_path.unlink()


@app.post("/api/tools/resize-image")
async def resize_image_endpoint(
    background_tasks: BackgroundTasks,
    image: UploadFile = File(...),
    width: int = 800,
    height: int = 600
):
    """Resize image to specified dimensions"""
    content_type = image.content_type or ""
    if not content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    task_id = str(uuid.uuid4())
    ext = Path(image.filename).suffix if image.filename else ".jpg"
    image_path = UPLOAD_DIR / f"{task_id}_{image.filename}"
    output_path = OUTPUT_DIR / task_id / f"resized_{width}x{height}{ext}"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(image_path, "wb") as buffer:
        shutil.copyfileobj(image.file, buffer)

    original_size = image_path.stat().st_size
    set_tool_task(task_id, {
        "type": "resize-image",
        "filename": image.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "image",
        "original_size": original_size,
        "params": {"width": width, "height": height}
    })

    background_tasks.add_task(process_resize_image, task_id, image_path, output_path, width, height)
    return {"task_id": task_id, "message": "Processing started"}


def process_loop_video(task_id: str, video_path: Path, output_path: Path, loops: int):
    """Loop video multiple times"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        cmd = [
            "ffmpeg", "-stream_loop", str(loops - 1),
            "-i", str(video_path),
            "-c", "copy",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg loop failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/loop-video")
async def loop_video_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    loops: int = 2
):
    """Loop video multiple times"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    if loops < 2:
        loops = 2
    if loops > 10:
        loops = 10

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"looped_{loops}x.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "loop-video",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {"loops": loops}
    })

    background_tasks.add_task(process_loop_video, task_id, video_path, output_path, loops)
    return {"task_id": task_id, "message": "Processing started"}


# ============== MORE FEATURES ==============

def process_mute_video(task_id: str, video_path: Path, output_path: Path):
    """Remove audio from video"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-c:v", "copy", "-an",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg mute failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/mute-video")
async def mute_video_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...)
):
    """Remove audio from video"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "muted.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "mute-video",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {}
    })

    background_tasks.add_task(process_mute_video, task_id, video_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


def process_video_filter(task_id: str, video_path: Path, output_path: Path, filter_type: str):
    """Apply filter to video"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        filters = {
            "grayscale": "colorchannelmixer=.3:.4:.3:0:.3:.4:.3:0:.3:.4:.3",
            "sepia": "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131",
            "negative": "negate",
            "blur": "boxblur=5:1",
            "sharpen": "unsharp=5:5:1.0:5:5:0.0",
            "vintage": "curves=vintage",
            "vignette": "vignette",
            "mirror": "crop=iw/2:ih:0:0,split[left][tmp];[tmp]hflip[right];[left][right]hstack",
        }

        vf = filters.get(filter_type, filters["grayscale"])

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", vf,
            "-c:a", "copy",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg filter failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/video-filter")
async def video_filter_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    filter_type: str = "grayscale"
):
    """Apply filter to video"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    valid_filters = ["grayscale", "sepia", "negative", "blur", "sharpen", "vintage", "vignette", "mirror"]
    if filter_type not in valid_filters:
        filter_type = "grayscale"

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / f"filtered_{filter_type}.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "video-filter",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {"filter": filter_type}
    })

    background_tasks.add_task(process_video_filter, task_id, video_path, output_path, filter_type)
    return {"task_id": task_id, "message": "Processing started"}


def process_trim_audio(task_id: str, audio_path: Path, output_path: Path, start: float, end: float):
    """Trim audio file"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        duration = end - start
        cmd = [
            "ffmpeg", "-i", str(audio_path),
            "-ss", str(start),
            "-t", str(duration),
            "-c", "copy",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg trim audio failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if audio_path.exists():
            audio_path.unlink()


@app.post("/api/tools/trim-audio")
async def trim_audio_endpoint(
    background_tasks: BackgroundTasks,
    audio: UploadFile = File(...),
    start: float = 0,
    end: float = 30
):
    """Trim audio file"""
    content_type = audio.content_type or ""
    if not content_type.startswith("audio/"):
        raise HTTPException(status_code=400, detail="File must be audio")

    task_id = str(uuid.uuid4())
    ext = Path(audio.filename).suffix if audio.filename else ".mp3"
    audio_path = UPLOAD_DIR / f"{task_id}_{audio.filename}"
    output_path = OUTPUT_DIR / task_id / f"trimmed{ext}"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(audio_path, "wb") as buffer:
        shutil.copyfileobj(audio.file, buffer)

    original_size = audio_path.stat().st_size
    set_tool_task(task_id, {
        "type": "trim-audio",
        "filename": audio.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "audio",
        "original_size": original_size,
        "params": {"start": start, "end": end}
    })

    background_tasks.add_task(process_trim_audio, task_id, audio_path, output_path, start, end)
    return {"task_id": task_id, "message": "Processing started"}


def process_extract_frame(task_id: str, video_path: Path, output_path: Path, timestamp: float):
    """Extract frame from video as image"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-ss", str(timestamp),
            "-vframes", "1",
            "-q:v", "2",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg extract frame failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/extract-frame")
async def extract_frame_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    timestamp: float = 0
):
    """Extract frame from video as image"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "frame.jpg"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "extract-frame",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "image",
        "original_size": original_size,
        "params": {"timestamp": timestamp}
    })

    background_tasks.add_task(process_extract_frame, task_id, video_path, output_path, timestamp)
    return {"task_id": task_id, "message": "Processing started"}


def process_adjust_volume(task_id: str, video_path: Path, output_path: Path, volume: float):
    """Adjust video audio volume"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-af", f"volume={volume}",
            "-c:v", "copy",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg volume adjust failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/adjust-volume")
async def adjust_volume_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    volume: float = 1.5
):
    """Adjust video audio volume"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    # Clamp volume between 0 and 5
    volume = max(0, min(5, volume))

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "volume_adjusted.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "adjust-volume",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {"volume": volume}
    })

    background_tasks.add_task(process_adjust_volume, task_id, video_path, output_path, volume)
    return {"task_id": task_id, "message": "Processing started"}


def process_boomerang(task_id: str, video_path: Path, output_path: Path):
    """Create boomerang effect (forward + reverse)"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        # Create boomerang by concatenating forward and reverse
        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-filter_complex", "[0:v]reverse,fifo[r];[0:v][r]concat=n=2:v=1[v];[0:a]areverse,afifo[ra];[0:a][ra]concat=n=2:v=0:a=1[a]",
            "-map", "[v]", "-map", "[a]",
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg boomerang failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/boomerang")
async def boomerang_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...)
):
    """Create boomerang effect"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "boomerang.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "boomerang",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {}
    })

    background_tasks.add_task(process_boomerang, task_id, video_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


def process_fade(task_id: str, video_path: Path, output_path: Path, fade_in: float, fade_out: float, duration: float):
    """Add fade in/out effects to video"""
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        fade_filter = []
        if fade_in > 0:
            fade_filter.append(f"fade=t=in:st=0:d={fade_in}")
        if fade_out > 0:
            fade_filter.append(f"fade=t=out:st={duration - fade_out}:d={fade_out}")

        vf = ",".join(fade_filter) if fade_filter else "null"

        audio_filter = []
        if fade_in > 0:
            audio_filter.append(f"afade=t=in:st=0:d={fade_in}")
        if fade_out > 0:
            audio_filter.append(f"afade=t=out:st={duration - fade_out}:d={fade_out}")

        af = ",".join(audio_filter) if audio_filter else "anull"

        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", vf,
            "-af", af,
            str(output_path), "-y"
        ]

        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100,
                "status": "completed",
                "output_file": str(output_path),
                "output_size": output_size
            })
        else:
            raise Exception("FFmpeg fade failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/fade")
async def fade_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    fade_in: float = 1.0,
    fade_out: float = 1.0
):
    """Add fade in/out effects to video"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    task_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "faded.mp4"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    # Get video duration
    duration = get_video_duration(video_path)

    original_size = video_path.stat().st_size
    set_tool_task(task_id, {
        "type": "fade",
        "filename": video.filename,
        "progress": 0,
        "status": "processing",
        "error": None,
        "output_file": None,
        "output_type": "video",
        "original_size": original_size,
        "params": {"fade_in": fade_in, "fade_out": fade_out}
    })

    background_tasks.add_task(process_fade, task_id, video_path, output_path, fade_in, fade_out, duration)
    return {"task_id": task_id, "message": "Processing started"}


# ============== REMOVE BACKGROUND ==============

def process_remove_background_image(task_id: str, input_path: Path, output_path: Path):
    """Remove background from image using AI"""
    try:
        from rembg import remove
        from PIL import Image

        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        # Load image
        input_image = Image.open(input_path)

        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 40})

        # Remove background
        output_image = remove(input_image)

        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 80})

        # Save as PNG with transparency
        output_image.save(output_path, "PNG")

        output_size = output_path.stat().st_size if output_path.exists() else 0
        set_tool_task(task_id, {
            **get_tool_task(task_id),
            "progress": 100,
            "status": "completed",
            "output_file": str(output_path),
            "output_size": output_size
        })
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


def process_remove_background_video(task_id: str, video_path: Path, output_path: Path):
    """Remove background from video using AI (frame by frame)"""
    try:
        from rembg import remove
        from PIL import Image
        import tempfile

        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 5})

        # Create temp directory for frames
        frames_dir = OUTPUT_DIR / task_id / "frames"
        frames_out_dir = OUTPUT_DIR / task_id / "frames_out"
        frames_dir.mkdir(exist_ok=True)
        frames_out_dir.mkdir(exist_ok=True)

        # Extract frames from video
        extract_cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", "fps=30",
            str(frames_dir / "frame_%05d.png"), "-y"
        ]
        subprocess.run(extract_cmd, capture_output=True)

        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})

        # Get list of frames
        frame_files = sorted(frames_dir.glob("frame_*.png"))
        total_frames = len(frame_files)

        if total_frames == 0:
            raise Exception("No frames extracted from video")

        # Process each frame
        for i, frame_path in enumerate(frame_files):
            input_image = Image.open(frame_path)
            output_image = remove(input_image)
            output_image.save(frames_out_dir / frame_path.name, "PNG")

            # Update progress (20-90%)
            progress = 20 + int((i / total_frames) * 70)
            set_tool_task(task_id, {**get_tool_task(task_id), "progress": progress})

        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 90})

        # Get original video fps
        fps_cmd = ["ffprobe", "-v", "error", "-select_streams", "v:0",
                   "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", str(video_path)]
        fps_result = subprocess.run(fps_cmd, capture_output=True, text=True)
        fps = fps_result.stdout.strip()
        if "/" in fps:
            num, den = fps.split("/")
            fps = str(int(int(num) / int(den)))
        fps = fps or "30"

        # Reassemble video with transparency (WebM with alpha)
        assemble_cmd = [
            "ffmpeg", "-framerate", fps,
            "-i", str(frames_out_dir / "frame_%05d.png"),
            "-c:v", "libvpx-vp9",
            "-pix_fmt", "yuva420p",
            "-auto-alt-ref", "0",
            str(output_path), "-y"
        ]
        subprocess.run(assemble_cmd, capture_output=True)

        # Cleanup frames
        shutil.rmtree(frames_dir, ignore_errors=True)
        shutil.rmtree(frames_out_dir, ignore_errors=True)

        output_size = output_path.stat().st_size if output_path.exists() else 0
        set_tool_task(task_id, {
            **get_tool_task(task_id),
            "progress": 100,
            "status": "completed",
            "output_file": str(output_path),
            "output_size": output_size
        })
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if video_path.exists():
            video_path.unlink()


@app.post("/api/tools/remove-background")
async def remove_background_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    """Remove background from image or video using AI"""
    content_type = file.content_type or ""

    is_image = content_type.startswith("image/")
    is_video = content_type.startswith("video/")

    if not is_image and not is_video:
        raise HTTPException(status_code=400, detail="File must be an image or video")

    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"

    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    original_size = input_path.stat().st_size

    if is_image:
        output_path = OUTPUT_DIR / task_id / "transparent.png"
        set_tool_task(task_id, {
            "type": "remove-background",
            "filename": file.filename,
            "progress": 0,
            "status": "processing",
            "error": None,
            "output_file": None,
            "output_type": "image",
            "original_size": original_size,
            "params": {"media_type": "image"}
        })
        background_tasks.add_task(process_remove_background_image, task_id, input_path, output_path)
    else:
        output_path = OUTPUT_DIR / task_id / "transparent.webm"
        set_tool_task(task_id, {
            "type": "remove-background",
            "filename": file.filename,
            "progress": 0,
            "status": "processing",
            "error": None,
            "output_file": None,
            "output_type": "video",
            "original_size": original_size,
            "params": {"media_type": "video"}
        })
        background_tasks.add_task(process_remove_background_video, task_id, input_path, output_path)

    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 1: split-video - Split video into N equal segments
# ============================================================

def process_split_video(task_id: str, input_path: Path, output_dir: Path, segments: int):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 10})
        duration = get_video_duration(input_path)
        if duration <= 0:
            raise Exception("Could not determine video duration")
        segment_duration = duration / segments
        segment_files = []
        for i in range(segments):
            start = i * segment_duration
            seg_path = output_dir / f"segment_{i+1}.mp4"
            cmd = [
                "ffmpeg", "-i", str(input_path),
                "-ss", str(start), "-t", str(segment_duration),
                "-c", "copy", str(seg_path), "-y"
            ]
            if not run_ffmpeg(cmd):
                raise Exception(f"FFmpeg split segment {i+1} failed")
            segment_files.append(seg_path)
            progress = 10 + int(80 * (i + 1) / segments)
            set_tool_task(task_id, {**get_tool_task(task_id), "progress": progress})

        zip_path = output_dir / "segments.zip"
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            for sf in segment_files:
                zf.write(sf, sf.name)
        output_size = zip_path.stat().st_size if zip_path.exists() else 0
        set_tool_task(task_id, {
            **get_tool_task(task_id),
            "progress": 100, "status": "completed",
            "output_file": str(zip_path), "output_size": output_size
        })
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/split-video")
async def split_video_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    segments: int = 2
):
    """Split video into N equal segments"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")
    if segments < 2:
        raise HTTPException(status_code=400, detail="Segments must be at least 2")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    task_output_dir = OUTPUT_DIR / task_id
    task_output_dir.mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "split-video", "filename": video.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "video",
        "original_size": original_size, "params": {"segments": segments}
    })
    background_tasks.add_task(process_split_video, task_id, input_path, task_output_dir, segments)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 2: change-fps - Change video frame rate
# ============================================================

def process_change_fps(task_id: str, input_path: Path, output_path: Path, fps: int):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-filter:v", f"fps={fps}",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg change-fps failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/change-fps")
async def change_fps_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    fps: int = 30
):
    """Change video frame rate"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "fps_changed.mp4"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "change-fps", "filename": video.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "video",
        "original_size": original_size, "params": {"fps": fps}
    })
    background_tasks.add_task(process_change_fps, task_id, input_path, output_path, fps)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 3: deinterlace - Remove interlacing
# ============================================================

def process_deinterlace(task_id: str, input_path: Path, output_path: Path):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-vf", "yadif",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg deinterlace failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/deinterlace")
async def deinterlace_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...)
):
    """Remove interlacing from video"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "deinterlaced.mp4"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "deinterlace", "filename": video.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "video",
        "original_size": original_size, "params": {}
    })
    background_tasks.add_task(process_deinterlace, task_id, input_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 4: change-bitrate - Change video bitrate
# ============================================================

def process_change_bitrate(task_id: str, input_path: Path, output_path: Path, bitrate: str):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-b:v", bitrate,
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg change-bitrate failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/change-bitrate")
async def change_bitrate_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    bitrate: str = "2M"
):
    """Change video bitrate"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "bitrate_changed.mp4"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "change-bitrate", "filename": video.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "video",
        "original_size": original_size, "params": {"bitrate": bitrate}
    })
    background_tasks.add_task(process_change_bitrate, task_id, input_path, output_path, bitrate)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 5: green-screen - Chroma key removal
# ============================================================

def process_green_screen(task_id: str, input_path: Path, output_path: Path, color: str, similarity: float, blend: float):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-vf", f"chromakey={color}:{similarity}:{blend}",
            "-c:v", "libvpx-vp9", "-auto-alt-ref", "0",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg green-screen failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/green-screen")
async def green_screen_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    color: str = "0x00FF00",
    similarity: float = 0.3,
    blend: float = 0.1
):
    """Chroma key removal (replace green with transparent)"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "chromakey.webm"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "green-screen", "filename": video.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "video",
        "original_size": original_size,
        "params": {"color": color, "similarity": similarity, "blend": blend}
    })
    background_tasks.add_task(process_green_screen, task_id, input_path, output_path, color, similarity, blend)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 6: text-overlay - Add text on video
# ============================================================

def process_text_overlay(task_id: str, input_path: Path, output_path: Path, text: str, fontsize: int, x: str, y: str, color: str):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        safe_text = text.replace("'", "\\'").replace(":", "\\:")
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-vf", f"drawtext=text='{safe_text}':fontsize={fontsize}:fontcolor={color}:x={x}:y={y}",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg text-overlay failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/text-overlay")
async def text_overlay_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    text: str = "Sample Text",
    fontsize: int = 48,
    x: str = "(w-text_w)/2",
    y: str = "(h-text_h)/2",
    color: str = "white"
):
    """Add text overlay on video"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "text_overlay.mp4"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "text-overlay", "filename": video.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "video",
        "original_size": original_size,
        "params": {"text": text, "fontsize": fontsize, "x": x, "y": y, "color": color}
    })
    background_tasks.add_task(process_text_overlay, task_id, input_path, output_path, text, fontsize, x, y, color)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 7: video-snapshot - Take screenshot at timestamp
# ============================================================

def process_video_snapshot(task_id: str, input_path: Path, output_path: Path, timestamp: float):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-ss", str(timestamp),
            "-frames:v", "1",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg video-snapshot failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/video-snapshot")
async def video_snapshot_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    timestamp: float = 0
):
    """Take screenshot at a specific timestamp"""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{video.filename}"
    output_path = OUTPUT_DIR / task_id / "snapshot.png"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "video-snapshot", "filename": video.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "image",
        "original_size": original_size, "params": {"timestamp": timestamp}
    })
    background_tasks.add_task(process_video_snapshot, task_id, input_path, output_path, timestamp)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 8: audio-equalizer - Apply EQ preset
# ============================================================

EQ_PRESETS = {
    "bass_boost": "equalizer=f=100:width_type=o:width=2:g=6",
    "treble_boost": "equalizer=f=8000:width_type=o:width=2:g=6",
    "vocal_boost": "equalizer=f=3000:width_type=o:width=2:g=5",
    "flat": "anull",
    "rock": "equalizer=f=100:width_type=o:width=2:g=4,equalizer=f=400:width_type=o:width=2:g=-2,equalizer=f=2000:width_type=o:width=2:g=3,equalizer=f=8000:width_type=o:width=2:g=4",
    "electronic": "equalizer=f=60:width_type=o:width=2:g=6,equalizer=f=250:width_type=o:width=2:g=-2,equalizer=f=4000:width_type=o:width=2:g=4,equalizer=f=12000:width_type=o:width=2:g=5",
}


def process_audio_equalizer(task_id: str, input_path: Path, output_path: Path, preset: str):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        eq_filter = EQ_PRESETS.get(preset, EQ_PRESETS["flat"])
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-af", eq_filter,
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg audio-equalizer failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/audio-equalizer")
async def audio_equalizer_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    preset: str = "bass_boost"
):
    """Apply EQ preset to audio or video"""
    content_type = file.content_type or ""
    if not content_type.startswith("audio/") and not content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be audio or video")
    is_video = content_type.startswith("video/")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    ext = "mp4" if is_video else "mp3"
    output_path = OUTPUT_DIR / task_id / f"equalized.{ext}"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "audio-equalizer", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "audio",
        "original_size": original_size, "params": {"preset": preset}
    })
    background_tasks.add_task(process_audio_equalizer, task_id, input_path, output_path, preset)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 9: merge-audio - Concatenate multiple audio files
# ============================================================

def process_merge_audio(task_id: str, input_paths: List[Path], output_path: Path):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 10})
        # Create concat list file
        concat_file = output_path.parent / "concat_list.txt"
        with open(concat_file, "w") as f:
            for p in input_paths:
                f.write(f"file '{p}'\n")
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 30})
        cmd = [
            "ffmpeg", "-f", "concat", "-safe", "0",
            "-i", str(concat_file),
            "-c", "copy",
            str(output_path), "-y"
        ]
        if not run_ffmpeg(cmd):
            # Retry with re-encoding if copy fails
            cmd = [
                "ffmpeg", "-f", "concat", "-safe", "0",
                "-i", str(concat_file),
                "-acodec", "libmp3lame", "-b:a", "192k",
                str(output_path), "-y"
            ]
            if not run_ffmpeg(cmd):
                raise Exception("FFmpeg merge-audio failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        set_tool_task(task_id, {
            **get_tool_task(task_id),
            "progress": 100, "status": "completed",
            "output_file": str(output_path), "output_size": output_size
        })
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        for p in input_paths:
            if p.exists():
                p.unlink()
        concat_file = output_path.parent / "concat_list.txt"
        if concat_file.exists():
            concat_file.unlink()


@app.post("/api/tools/merge-audio")
async def merge_audio_endpoint(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...)
):
    """Concatenate multiple audio files"""
    if len(files) < 2:
        raise HTTPException(status_code=400, detail="At least 2 audio files are required")
    for f in files:
        content_type = f.content_type or ""
        if not content_type.startswith("audio/") and not content_type.startswith("video/"):
            raise HTTPException(status_code=400, detail=f"File {f.filename} must be audio or video")
    task_id = str(uuid.uuid4())
    task_dir = OUTPUT_DIR / task_id
    task_dir.mkdir(exist_ok=True)
    input_paths = []
    total_size = 0
    for i, f in enumerate(files):
        p = UPLOAD_DIR / f"{task_id}_{i}_{f.filename}"
        with open(p, "wb") as buffer:
            shutil.copyfileobj(f.file, buffer)
        total_size += p.stat().st_size
        input_paths.append(p)
    output_path = task_dir / "merged.mp3"
    set_tool_task(task_id, {
        "type": "merge-audio", "filename": files[0].filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "audio",
        "original_size": total_size, "params": {"file_count": len(files)}
    })
    background_tasks.add_task(process_merge_audio, task_id, input_paths, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 10: audio-reverb - Add reverb/echo
# ============================================================

def process_audio_reverb(task_id: str, input_path: Path, output_path: Path, delay: int, decay: float):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-af", f"aecho=0.8:0.88:{delay}:{decay}",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg audio-reverb failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/audio-reverb")
async def audio_reverb_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    delay: int = 500,
    decay: float = 0.5
):
    """Add reverb/echo effect"""
    content_type = file.content_type or ""
    if not content_type.startswith("audio/") and not content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be audio or video")
    is_video = content_type.startswith("video/")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    ext = "mp4" if is_video else "mp3"
    output_path = OUTPUT_DIR / task_id / f"reverb.{ext}"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "audio-reverb", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "audio",
        "original_size": original_size, "params": {"delay": delay, "decay": decay}
    })
    background_tasks.add_task(process_audio_reverb, task_id, input_path, output_path, delay, decay)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 11: reverse-audio - Reverse audio playback
# ============================================================

def process_reverse_audio(task_id: str, input_path: Path, output_path: Path):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-af", "areverse",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg reverse-audio failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/reverse-audio")
async def reverse_audio_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    """Reverse audio playback"""
    content_type = file.content_type or ""
    if not content_type.startswith("audio/"):
        raise HTTPException(status_code=400, detail="File must be audio")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    output_path = OUTPUT_DIR / task_id / "reversed.mp3"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "reverse-audio", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "audio",
        "original_size": original_size, "params": {}
    })
    background_tasks.add_task(process_reverse_audio, task_id, input_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 12: audio-bitrate - Change audio bitrate
# ============================================================

def process_audio_bitrate(task_id: str, input_path: Path, output_path: Path, bitrate: str):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-b:a", bitrate,
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg audio-bitrate failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/audio-bitrate")
async def audio_bitrate_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    bitrate: str = "192k"
):
    """Change audio bitrate"""
    content_type = file.content_type or ""
    if not content_type.startswith("audio/"):
        raise HTTPException(status_code=400, detail="File must be audio")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    output_path = OUTPUT_DIR / task_id / "rebitrate.mp3"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "audio-bitrate", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "audio",
        "original_size": original_size, "params": {"bitrate": bitrate}
    })
    background_tasks.add_task(process_audio_bitrate, task_id, input_path, output_path, bitrate)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 13: vocal-remover - Remove vocals using center channel removal
# ============================================================

def process_vocal_remover(task_id: str, input_path: Path, output_path: Path):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-af", "pan=stereo|c0=c0-c1|c1=c1-c0",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg vocal-remover failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/vocal-remover")
async def vocal_remover_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    """Remove vocals using center channel removal"""
    content_type = file.content_type or ""
    if not content_type.startswith("audio/"):
        raise HTTPException(status_code=400, detail="File must be audio")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    output_path = OUTPUT_DIR / task_id / "no_vocals.mp3"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "vocal-remover", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "audio",
        "original_size": original_size, "params": {}
    })
    background_tasks.add_task(process_vocal_remover, task_id, input_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 14: audio-visualizer - Generate waveform visualization video
# ============================================================

VISUALIZER_COLORS = {
    "amber": "0xFFBF00", "red": "0xFF0000", "green": "0x00FF00",
    "blue": "0x0000FF", "white": "0xFFFFFF", "cyan": "0x00FFFF",
    "magenta": "0xFF00FF", "yellow": "0xFFFF00", "orange": "0xFF8000",
    "purple": "0x8000FF",
}

VISUALIZER_MODES = {
    "wave": "line", "bar": "cline", "line": "point",
}


def _has_audio_stream(file_path: Path) -> bool:
    """Check if a file contains an audio stream using ffprobe"""
    cmd = [
        "ffprobe", "-v", "quiet", "-print_format", "json",
        "-show_streams", "-select_streams", "a", str(file_path)
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode == 0:
        data = json.loads(result.stdout)
        return len(data.get("streams", [])) > 0
    return False


def process_audio_visualizer(task_id: str, input_path: Path, output_path: Path, color: str, style: str):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        if not _has_audio_stream(input_path):
            raise Exception("Input file has no audio stream to visualize")
        hex_color = VISUALIZER_COLORS.get(color, "0xFFBF00")
        mode = VISUALIZER_MODES.get(style, "line")
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-map", "0:a",
            "-filter_complex", f"showwaves=s=1280x720:mode={mode}:colors={hex_color}",
            "-c:v", "libx264", "-pix_fmt", "yuv420p",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg audio-visualizer failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/audio-visualizer")
async def audio_visualizer_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    color: str = "amber",
    style: str = "wave"
):
    """Generate waveform visualization video from audio or video with audio"""
    content_type = file.content_type or ""
    if not (content_type.startswith("audio/") or content_type.startswith("video/")):
        raise HTTPException(status_code=400, detail="File must be audio or video")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    output_path = OUTPUT_DIR / task_id / "visualizer.mp4"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "audio-visualizer", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "video",
        "original_size": original_size, "params": {"color": color, "style": style}
    })
    background_tasks.add_task(process_audio_visualizer, task_id, input_path, output_path, color, style)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 15: image-watermark - Add text watermark to image
# ============================================================

def process_image_watermark(task_id: str, input_path: Path, output_path: Path, text: str, position: str, opacity: float, fontsize: int):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        position_map = {
            "center": ("(w-text_w)/2", "(h-text_h)/2"),
            "top-left": ("10", "10"),
            "top-right": ("w-text_w-10", "10"),
            "bottom-left": ("10", "h-text_h-10"),
            "bottom-right": ("w-text_w-10", "h-text_h-10"),
        }
        x, y = position_map.get(position, position_map["center"])
        alpha_val = max(0.0, min(1.0, opacity))
        safe_text = text.replace("'", "\\'").replace(":", "\\:")
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-vf", f"drawtext=text='{safe_text}':fontsize={fontsize}:fontcolor=white@{alpha_val}:x={x}:y={y}",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg image-watermark failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/image-watermark")
async def image_watermark_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    text: str = "Sample",
    position: str = "center",
    opacity: float = 0.5,
    fontsize: int = 36
):
    """Add text watermark to image"""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    output_path = OUTPUT_DIR / task_id / "watermarked.png"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "image-watermark", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "image",
        "original_size": original_size,
        "params": {"text": text, "position": position, "opacity": opacity, "fontsize": fontsize}
    })
    background_tasks.add_task(process_image_watermark, task_id, input_path, output_path, text, position, opacity, fontsize)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 16: image-rotate - Rotate image by angle
# ============================================================

def process_image_rotate(task_id: str, input_path: Path, output_path: Path, angle: int):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        if angle == 90:
            vf = "transpose=1"
        elif angle == 180:
            vf = "transpose=1,transpose=1"
        elif angle == 270:
            vf = "transpose=2"
        else:
            vf = f"rotate={angle}*PI/180:fillcolor=none"
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-vf", vf,
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg image-rotate failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/image-rotate")
async def image_rotate_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    angle: int = 90
):
    """Rotate image by angle"""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    output_path = OUTPUT_DIR / task_id / "rotated.png"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "image-rotate", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "image",
        "original_size": original_size, "params": {"angle": angle}
    })
    background_tasks.add_task(process_image_rotate, task_id, input_path, output_path, angle)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 17: image-filter - Apply visual filters to images
# ============================================================

IMAGE_FILTER_MAP = {
    "grayscale": "hue=s=0",
    "sepia": "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131",
    "invert": "negate",
    "blur": "boxblur=5",
    "sharpen": "unsharp=5:5:1.0:5:5:0.0",
    "emboss": "convolution=-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2",
    "edge": "edgedetect=low=0.1:high=0.4",
}


def process_image_filter(task_id: str, input_path: Path, output_path: Path, filter_type: str):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        vf = IMAGE_FILTER_MAP.get(filter_type, IMAGE_FILTER_MAP["grayscale"])
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-vf", vf,
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg image-filter failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/image-filter")
async def image_filter_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    filter_type: str = "grayscale"
):
    """Apply visual filters to images"""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    output_path = OUTPUT_DIR / task_id / "filtered.png"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "image-filter", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "image",
        "original_size": original_size, "params": {"filter_type": filter_type}
    })
    background_tasks.add_task(process_image_filter, task_id, input_path, output_path, filter_type)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 18: image-to-pdf - Convert image(s) to PDF
# ============================================================

def process_image_to_pdf(task_id: str, input_paths: List[Path], output_path: Path):
    try:
        from PIL import Image as PILImage
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        images = []
        for p in input_paths:
            img = PILImage.open(p)
            if img.mode == "RGBA":
                img = img.convert("RGB")
            images.append(img)
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 60})
        if len(images) == 1:
            images[0].save(str(output_path), "PDF")
        else:
            images[0].save(str(output_path), "PDF", save_all=True, append_images=images[1:])
        for img in images:
            img.close()
        output_size = output_path.stat().st_size if output_path.exists() else 0
        set_tool_task(task_id, {
            **get_tool_task(task_id),
            "progress": 100, "status": "completed",
            "output_file": str(output_path), "output_size": output_size
        })
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        for p in input_paths:
            if p.exists():
                p.unlink()


@app.post("/api/tools/image-to-pdf")
async def image_to_pdf_endpoint(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...)
):
    """Convert image(s) to PDF"""
    for f in files:
        if not f.content_type or not f.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail=f"File {f.filename} must be an image")
    task_id = str(uuid.uuid4())
    task_dir = OUTPUT_DIR / task_id
    task_dir.mkdir(exist_ok=True)
    input_paths = []
    total_size = 0
    for i, f in enumerate(files):
        p = UPLOAD_DIR / f"{task_id}_{i}_{f.filename}"
        with open(p, "wb") as buffer:
            shutil.copyfileobj(f.file, buffer)
        total_size += p.stat().st_size
        input_paths.append(p)
    output_path = task_dir / "output.pdf"
    set_tool_task(task_id, {
        "type": "image-to-pdf", "filename": files[0].filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "document",
        "original_size": total_size, "params": {"file_count": len(files)}
    })
    background_tasks.add_task(process_image_to_pdf, task_id, input_paths, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 19: blur-image - Add blur effect to image
# ============================================================

def process_blur_image(task_id: str, input_path: Path, output_path: Path, radius: int):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-vf", f"boxblur={radius}",
            str(output_path), "-y"
        ]
        if run_ffmpeg(cmd):
            output_size = output_path.stat().st_size if output_path.exists() else 0
            set_tool_task(task_id, {
                **get_tool_task(task_id),
                "progress": 100, "status": "completed",
                "output_file": str(output_path), "output_size": output_size
            })
        else:
            raise Exception("FFmpeg blur-image failed")
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/blur-image")
async def blur_image_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    radius: int = 10
):
    """Add blur effect to image"""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    output_path = OUTPUT_DIR / task_id / "blurred.png"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "blur-image", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "image",
        "original_size": original_size, "params": {"radius": radius}
    })
    background_tasks.add_task(process_blur_image, task_id, input_path, output_path, radius)
    return {"task_id": task_id, "message": "Processing started"}


# ============================================================
# TOOL 20: image-metadata - View EXIF/metadata from image
# ============================================================

def process_image_metadata(task_id: str, input_path: Path):
    try:
        set_tool_task(task_id, {**get_tool_task(task_id), "progress": 20})
        cmd = [
            "ffprobe", "-v", "quiet", "-print_format", "json",
            "-show_format", "-show_streams",
            str(input_path)
        ]
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode == 0:
            metadata = json.loads(result.stdout)
        else:
            metadata = {"error": "Could not extract metadata", "stderr": result.stderr}
        set_tool_task(task_id, {
            **get_tool_task(task_id),
            "progress": 100, "status": "completed",
            "output_file": None, "output_size": 0,
            "params": {**get_tool_task(task_id).get("params", {}), "metadata": metadata}
        })
    except Exception as e:
        set_tool_task(task_id, {**get_tool_task(task_id), "status": "failed", "error": str(e)})
    finally:
        if input_path.exists():
            input_path.unlink()


@app.post("/api/tools/image-metadata")
async def image_metadata_endpoint(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    """View EXIF/metadata from image or video"""
    content_type = file.content_type or ""
    if not content_type.startswith("image/") and not content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be an image or video")
    task_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{task_id}_{file.filename}"
    (OUTPUT_DIR / task_id).mkdir(exist_ok=True)
    with open(input_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    original_size = input_path.stat().st_size
    set_tool_task(task_id, {
        "type": "image-metadata", "filename": file.filename,
        "progress": 0, "status": "processing", "error": None,
        "output_file": None, "output_type": "metadata",
        "original_size": original_size, "params": {}
    })
    background_tasks.add_task(process_image_metadata, task_id, input_path)
    return {"task_id": task_id, "message": "Processing started"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
