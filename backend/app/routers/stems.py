"""Stem separation endpoints: upload, split, progress, download, frames."""

import io
import shutil
import zipfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed

from fastapi import APIRouter, BackgroundTasks, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, StreamingResponse

from app.services.task_manager import get_task_manager
from app.services.file_manager import get_file_manager, UPLOAD_DIR, OUTPUT_DIR
from app.services.ffmpeg import get_ffmpeg
from app.services.demucs import process_stem_separation

router = APIRouter()
executor = ThreadPoolExecutor(max_workers=4)


async def process_video(task_id: str, video_path: Path):
    """Process video to separate audio tracks with parallel operations."""
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()

    try:
        output_dir = OUTPUT_DIR / task_id
        output_dir.mkdir(exist_ok=True)

        video_duration = ffmpeg.get_duration(video_path)
        tm.set(task_id, {
            "task_type": "stem",
            "progress": 5,
            "status": "processing",
            "video_duration": video_duration,
        })

        # PHASE 1: Extract frames and audio in PARALLEL
        audio_path = output_dir / "audio.wav"
        frames = []

        futures = {}
        futures["audio"] = executor.submit(ffmpeg.extract_audio, video_path, audio_path)

        if 0 < video_duration <= 60:
            futures["frames"] = executor.submit(ffmpeg.extract_frames, video_path, output_dir)

        if not futures["audio"].result():
            raise Exception("FFmpeg audio extraction failed")

        if "frames" in futures:
            frames = futures["frames"].result()

        tm.update(task_id, progress=15)

        # PHASE 2: Run Demucs
        import os
        demucs_output = output_dir / "separated"
        env = os.environ.copy()
        env["TORCHAUDIO_BACKEND"] = "soundfile"

        try:
            import torch
            device_flag = ["-d", "cuda"] if torch.cuda.is_available() else []
        except Exception:
            device_flag = []

        import subprocess
        cmd = [
            "python", "-m", "demucs",
            "--name", "htdemucs_ft",
            *device_flag,
            "-o", str(demucs_output),
            str(audio_path),
        ]

        result = subprocess.run(cmd, capture_output=True, text=True, env=env)
        if result.returncode != 0:
            raise Exception(f"Demucs separation failed: {result.stderr}")

        tm.update(task_id, progress=60)

        separated_dir = demucs_output / "htdemucs_ft" / "audio"
        vocals_file = separated_dir / "vocals.wav"
        bass_file = separated_dir / "bass.wav"
        drums_file = separated_dir / "drums.wav"
        other_file = separated_dir / "other.wav"

        if not vocals_file.exists():
            raise Exception("Demucs output files not found")

        # PHASE 3: Create instrumental mix
        no_vocals_file = output_dir / "no_vocals.wav"
        mix_cmd = ["ffmpeg"]
        for f in [bass_file, drums_file, other_file]:
            mix_cmd.extend(["-i", str(f)])
        mix_cmd.extend([
            "-filter_complex", "[0:a][1:a][2:a]amix=inputs=3:duration=longest",
            str(no_vocals_file), "-y",
        ])
        ffmpeg.run(mix_cmd)

        tm.update(task_id, progress=70)

        # PHASE 4: Parallel final conversions
        video_no_vocals = output_dir / "video_no_vocals.mp4"
        video_no_audio = output_dir / "video_no_audio.mp4"
        original_video = output_dir / "original.mp4"
        vocals_mp3 = output_dir / "vocals.mp3"
        instrumental_mp3 = output_dir / "instrumental.mp3"
        bass_mp3 = output_dir / "bass.mp3"
        drums_mp3 = output_dir / "drums.mp3"
        other_mp3 = output_dir / "other.mp3"

        def create_video_with_audio(vp, ap, op):
            cmd = [
                "ffmpeg", "-i", str(vp), "-i", str(ap),
                "-c:v", "copy", "-map", "0:v:0", "-map", "1:a:0",
                "-shortest", str(op), "-y",
            ]
            return ffmpeg.run_check(cmd)

        def create_silent_video(vp, op):
            cmd = ["ffmpeg", "-i", str(vp), "-c", "copy", "-an", str(op), "-y"]
            return ffmpeg.run_check(cmd)

        parallel_tasks = [
            executor.submit(create_video_with_audio, video_path, no_vocals_file, video_no_vocals),
            executor.submit(create_silent_video, video_path, video_no_audio),
            executor.submit(shutil.copy, video_path, original_video),
            executor.submit(ffmpeg.convert_to_mp3, vocals_file, vocals_mp3),
            executor.submit(ffmpeg.convert_to_mp3, no_vocals_file, instrumental_mp3),
            executor.submit(ffmpeg.convert_to_mp3, bass_file, bass_mp3),
            executor.submit(ffmpeg.convert_to_mp3, drums_file, drums_mp3),
            executor.submit(ffmpeg.convert_to_mp3, other_file, other_mp3),
        ]

        for future in as_completed(parallel_tasks):
            future.result()

        tm.set(task_id, {
            "task_type": "stem",
            "progress": 100,
            "status": "completed",
            "files": {
                "no_vocals": str(video_no_vocals),
                "vocals_only": str(vocals_mp3),
                "no_audio": str(video_no_audio),
                "instrumental": str(instrumental_mp3),
                "bass": str(bass_mp3),
                "drums": str(drums_mp3),
                "other": str(other_mp3),
                "original": str(original_video),
            },
            "frames": frames,
            "video_duration": video_duration,
        })

    except Exception as e:
        tm.set(task_id, {
            "task_type": "stem",
            "progress": 0,
            "status": "failed",
            "error": str(e),
        })
        raise


@router.get("/")
async def root():
    return {"message": "Audio Splitter API - Manga Edition", "status": "ready"}


@router.post("/api/upload")
async def upload_video(background_tasks: BackgroundTasks, video: UploadFile = File(...)):
    """Upload a video file and start processing."""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    fm = get_file_manager()
    task_id = fm.generate_task_id()
    video_path = fm.save_upload(task_id, video)
    fm.create_output_dir(task_id)

    tm = get_task_manager()
    tm.set(task_id, {
        "task_type": "stem",
        "progress": 0,
        "status": "processing",
    })

    background_tasks.add_task(process_video, task_id, video_path)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/api/split")
async def split_audio(
    background_tasks: BackgroundTasks,
    audio: UploadFile = File(...),
    stems: int = 2,
):
    """Split audio into stems using Demucs."""
    if stems not in [2, 4, 5]:
        raise HTTPException(status_code=400, detail="Stems must be 2, 4, or 5")

    content_type = audio.content_type or ""
    if not (content_type.startswith("audio/") or content_type.startswith("video/")):
        raise HTTPException(status_code=400, detail="File must be audio or video")

    fm = get_file_manager()
    ffmpeg = get_ffmpeg()
    tm = get_task_manager()
    task_id = fm.generate_task_id()

    original_ext = Path(audio.filename).suffix if audio.filename else ".wav"
    audio_path = UPLOAD_DIR / f"{task_id}{original_ext}"

    with open(audio_path, "wb") as buffer:
        shutil.copyfileobj(audio.file, buffer)

    # Extract audio from video if needed
    if content_type.startswith("video/"):
        wav_path = UPLOAD_DIR / f"{task_id}.wav"
        if not ffmpeg.extract_audio(audio_path, wav_path):
            raise HTTPException(status_code=500, detail="Failed to extract audio from video")
        audio_path.unlink()
        audio_path = wav_path

    tm.set(task_id, {
        "task_type": "stem",
        "status": "processing",
        "progress": 0,
    })

    background_tasks.add_task(process_stem_separation, task_id, audio_path, stems)
    return {"task_id": task_id, "message": "Stem separation started"}


@router.get("/api/progress/{task_id}")
async def get_progress(task_id: str):
    """Get progress of a stem task."""
    tm = get_task_manager()
    task = tm.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.get("/api/download/{task_id}/{file_type}")
async def download_file(task_id: str, file_type: str):
    """Download a processed stem file."""
    tm = get_task_manager()
    task = tm.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task["status"] != "completed":
        raise HTTPException(status_code=400, detail="Task not completed yet")
    if not task.get("files") or file_type not in task["files"]:
        raise HTTPException(status_code=404, detail="File type not found")

    file_path = Path(task["files"][file_type])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    media_type = "video/mp4" if file_type in ["no_vocals", "no_audio", "original"] else "audio/mpeg"
    return FileResponse(path=file_path, media_type=media_type, filename=file_path.name)


@router.get("/api/frames/{task_id}/{frame_index}")
async def get_frame(task_id: str, frame_index: int):
    """Get a specific frame by index."""
    tm = get_task_manager()
    task = tm.get(task_id)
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

    return FileResponse(path=frame_path, media_type="image/jpeg", filename=frame_path.name)


@router.get("/api/frames/{task_id}/all")
async def download_all_frames(task_id: str):
    """Download all frames as a zip file."""
    tm = get_task_manager()
    task = tm.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task["status"] != "completed":
        raise HTTPException(status_code=400, detail="Task not completed yet")

    frames = task.get("frames", [])
    if not frames:
        raise HTTPException(status_code=404, detail="No frames available")

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
        for frame_path in frames:
            path = Path(frame_path)
            if path.exists():
                zip_file.write(path, path.name)

    zip_buffer.seek(0)
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename=frames_{task_id}.zip"},
    )
