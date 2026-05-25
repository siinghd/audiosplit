"""Audio tool endpoints: extract, convert, trim, adjust-volume, normalize, fade, speed, waveform, noise-reduce."""

import shutil
from pathlib import Path
from typing import List

from fastapi import APIRouter, BackgroundTasks, File, HTTPException, UploadFile

from app.services.task_manager import get_task_manager
from app.services.file_manager import get_file_manager, UPLOAD_DIR, OUTPUT_DIR
from app.services.ffmpeg import get_ffmpeg

router = APIRouter(prefix="/api/tools")


def _init_audio_task(audio: UploadFile, tool_type: str, output_name: str, params: dict):
    """Common init for audio tool endpoints."""
    content_type = audio.content_type or ""
    if not content_type.startswith("audio/") and not content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be audio or video")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    audio_path = fm.save_upload(task_id, audio)
    output_dir = fm.create_output_dir(task_id)
    output_path = output_dir / output_name
    original_size = audio_path.stat().st_size
    tm.init_tool_task(task_id, tool_type, audio.filename or "audio", "audio", original_size, params)
    return task_id, audio_path, output_path


# ---- Processing functions ----

def _process_extract_audio(task_id: str, video_path: Path, output_path: Path, format: str, bitrate: str):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        format_cmds = {
            "mp3": ["-vn", "-acodec", "libmp3lame", "-b:a", bitrate],
            "wav": ["-vn", "-acodec", "pcm_s16le", "-ar", "44100", "-ac", "2"],
            "aac": ["-vn", "-acodec", "aac", "-b:a", bitrate],
            "flac": ["-vn", "-acodec", "flac"],
        }
        args = format_cmds.get(format, format_cmds["mp3"])
        cmd = ["ffmpeg", "-i", str(video_path)] + args + [str(output_path), "-y"]
        result = ffmpeg.run(cmd)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")
        output_size = output_path.stat().st_size
        original_size = video_path.stat().st_size
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_type="audio", original_size=original_size, output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_convert_audio(task_id: str, audio_path: Path, output_path: Path, format: str, bitrate: str):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(audio_path)]
        format_args = {
            "mp3": ["-codec:a", "libmp3lame", "-b:a", bitrate],
            "wav": ["-codec:a", "pcm_s16le"],
            "flac": ["-codec:a", "flac"],
            "aac": ["-codec:a", "aac", "-b:a", bitrate],
            "ogg": ["-codec:a", "libvorbis", "-b:a", bitrate],
        }
        cmd.extend(format_args.get(format, format_args["mp3"]))
        cmd.extend([str(output_path), "-y"])
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg audio convert failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        audio_path.unlink(missing_ok=True)


def _process_trim_audio(task_id: str, audio_path: Path, output_path: Path, start: float, end: float):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        duration = end - start
        cmd = ["ffmpeg", "-i", str(audio_path), "-ss", str(start), "-t", str(duration), "-c", "copy", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg trim audio failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        audio_path.unlink(missing_ok=True)


def _process_normalize_audio(task_id: str, audio_path: Path, output_path: Path):
    """Two-pass loudnorm normalization."""
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 10, "processing")
        # Pass 1: Measure loudness
        cmd1 = [
            "ffmpeg", "-i", str(audio_path),
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json",
            "-f", "null", "-",
        ]
        result = ffmpeg.run(cmd1)
        tm.update_progress(task_id, 50, "processing")

        # Pass 2: Apply normalization with simple loudnorm
        cmd2 = [
            "ffmpeg", "-i", str(audio_path),
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
            str(output_path), "-y",
        ]
        if not ffmpeg.run_check(cmd2):
            raise Exception("FFmpeg normalize failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        audio_path.unlink(missing_ok=True)


def _process_audio_fade(task_id: str, audio_path: Path, output_path: Path, fade_in: float, fade_out: float):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        duration = ffmpeg.get_duration(audio_path)
        filters = []
        if fade_in > 0:
            filters.append(f"afade=t=in:st=0:d={fade_in}")
        if fade_out > 0:
            filters.append(f"afade=t=out:st={duration - fade_out}:d={fade_out}")
        af = ",".join(filters) if filters else "anull"
        cmd = ["ffmpeg", "-i", str(audio_path), "-af", af, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg audio fade failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        audio_path.unlink(missing_ok=True)


def _process_audio_speed(task_id: str, audio_path: Path, output_path: Path, speed: float):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        # Chain atempo for speeds outside 0.5-2.0
        if speed <= 0.5:
            af = f"atempo=0.5,atempo={speed / 0.5}"
        elif speed >= 2.0:
            af = f"atempo=2.0,atempo={speed / 2.0}"
        else:
            af = f"atempo={speed}"
        cmd = ["ffmpeg", "-i", str(audio_path), "-af", af, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg audio speed failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        audio_path.unlink(missing_ok=True)


def _process_waveform(task_id: str, audio_path: Path, output_path: Path, width: int, height: int, color: str):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = [
            "ffmpeg", "-i", str(audio_path),
            "-filter_complex", f"showwavespic=s={width}x{height}:colors={color}",
            "-frames:v", "1",
            str(output_path), "-y",
        ]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg waveform generation failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_type="image", output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        audio_path.unlink(missing_ok=True)


def _process_noise_reduce(task_id: str, audio_path: Path, output_path: Path, strength: float):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        # afftdn: FFT-based noise reduction
        af = f"afftdn=nf=-{strength}"
        cmd = ["ffmpeg", "-i", str(audio_path), "-af", af, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg noise reduction failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        audio_path.unlink(missing_ok=True)


# ---- API Endpoints ----

@router.post("/extract-audio")
async def extract_audio_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), format: str = "mp3", bitrate: str = "192k"):
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    video_path = fm.save_upload(task_id, video)
    output_dir = fm.create_output_dir(task_id)
    output_path = output_dir / f"audio.{format}"
    tm.init_tool_task(task_id, "extract-audio", video.filename or "video", "audio", params={"format": format, "bitrate": bitrate})
    background_tasks.add_task(_process_extract_audio, task_id, video_path, output_path, format, bitrate)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/convert-audio")
async def convert_audio_endpoint(background_tasks: BackgroundTasks, audio: UploadFile = File(...), format: str = "mp3", bitrate: str = "192k"):
    valid_formats = ["mp3", "wav", "flac", "aac", "ogg"]
    if format not in valid_formats:
        format = "mp3"
    task_id, audio_path, output_path = _init_audio_task(audio, "convert-audio", f"converted.{format}", {"format": format, "bitrate": bitrate})
    background_tasks.add_task(_process_convert_audio, task_id, audio_path, output_path, format, bitrate)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/trim-audio")
async def trim_audio_endpoint(background_tasks: BackgroundTasks, audio: UploadFile = File(...), start: float = 0, end: float = 30):
    ext = Path(audio.filename).suffix if audio.filename else ".mp3"
    task_id, audio_path, output_path = _init_audio_task(audio, "trim-audio", f"trimmed{ext}", {"start": start, "end": end})
    background_tasks.add_task(_process_trim_audio, task_id, audio_path, output_path, start, end)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/normalize-audio")
async def normalize_audio_endpoint(background_tasks: BackgroundTasks, audio: UploadFile = File(...)):
    ext = Path(audio.filename).suffix if audio.filename else ".mp3"
    task_id, audio_path, output_path = _init_audio_task(audio, "normalize-audio", f"normalized{ext}", {})
    background_tasks.add_task(_process_normalize_audio, task_id, audio_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/audio-fade")
async def audio_fade_endpoint(background_tasks: BackgroundTasks, audio: UploadFile = File(...), fade_in: float = 2.0, fade_out: float = 2.0):
    ext = Path(audio.filename).suffix if audio.filename else ".mp3"
    task_id, audio_path, output_path = _init_audio_task(audio, "audio-fade", f"faded{ext}", {"fade_in": fade_in, "fade_out": fade_out})
    background_tasks.add_task(_process_audio_fade, task_id, audio_path, output_path, fade_in, fade_out)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/audio-speed")
async def audio_speed_endpoint(background_tasks: BackgroundTasks, audio: UploadFile = File(...), speed: float = 1.5):
    speed = max(0.25, min(4.0, speed))
    ext = Path(audio.filename).suffix if audio.filename else ".mp3"
    task_id, audio_path, output_path = _init_audio_task(audio, "audio-speed", f"speed_{speed}x{ext}", {"speed": speed})
    background_tasks.add_task(_process_audio_speed, task_id, audio_path, output_path, speed)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/waveform")
async def waveform_endpoint(background_tasks: BackgroundTasks, audio: UploadFile = File(...), width: int = 1200, height: int = 300, color: str = "0x8b5cf6"):
    task_id, audio_path, output_path = _init_audio_task(audio, "waveform", "waveform.png", {"width": width, "height": height, "color": color})
    # Override output_type
    tm = get_task_manager()
    tm.update(task_id, output_type="image")
    background_tasks.add_task(_process_waveform, task_id, audio_path, output_path, width, height, color)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/noise-reduce")
async def noise_reduce_endpoint(background_tasks: BackgroundTasks, audio: UploadFile = File(...), strength: float = 25):
    strength = max(5, min(50, strength))
    ext = Path(audio.filename).suffix if audio.filename else ".mp3"
    task_id, audio_path, output_path = _init_audio_task(audio, "noise-reduce", f"denoised{ext}", {"strength": strength})
    background_tasks.add_task(_process_noise_reduce, task_id, audio_path, output_path, strength)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Audio Equalizer ----

EQ_PRESETS = {
    "bass_boost": "equalizer=f=100:width_type=o:width=2:g=6",
    "treble_boost": "equalizer=f=8000:width_type=o:width=2:g=6",
    "vocal_boost": "equalizer=f=3000:width_type=o:width=2:g=5",
    "flat": "anull",
    "rock": "equalizer=f=100:width_type=o:width=2:g=4,equalizer=f=400:width_type=o:width=2:g=-2,equalizer=f=2000:width_type=o:width=2:g=3,equalizer=f=8000:width_type=o:width=2:g=4",
    "electronic": "equalizer=f=60:width_type=o:width=2:g=6,equalizer=f=250:width_type=o:width=2:g=-2,equalizer=f=4000:width_type=o:width=2:g=4,equalizer=f=12000:width_type=o:width=2:g=5",
}


def _process_audio_equalizer(task_id, audio_path, output_path, preset):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        eq_filter = EQ_PRESETS.get(preset, EQ_PRESETS["flat"])
        cmd = ["ffmpeg", "-i", str(audio_path), "-af", eq_filter, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg audio-equalizer failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/audio-equalizer")
async def audio_equalizer_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...), preset: str = "bass_boost"):
    ext = Path(file.filename).suffix if file.filename else ".mp3"
    task_id, audio_path, output_path = _init_audio_task(file, "audio-equalizer", f"equalized{ext}", {"preset": preset})
    background_tasks.add_task(_process_audio_equalizer, task_id, audio_path, output_path, preset)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Merge Audio ----

def _process_merge_audio(task_id, input_paths, output_path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 10, "processing")
        concat_file = output_path.parent / "concat_list.txt"
        with open(concat_file, "w") as f:
            for p in input_paths:
                f.write(f"file '{p}'\n")
        tm.update_progress(task_id, 30, "processing")
        cmd = ["ffmpeg", "-f", "concat", "-safe", "0", "-i", str(concat_file), "-c", "copy", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            cmd = ["ffmpeg", "-f", "concat", "-safe", "0", "-i", str(concat_file), "-acodec", "libmp3lame", "-b:a", "192k", str(output_path), "-y"]
            if not ffmpeg.run_check(cmd):
                raise Exception("FFmpeg merge-audio failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        for p in input_paths:
            p.unlink(missing_ok=True)
        concat_file = output_path.parent / "concat_list.txt"
        if concat_file.exists():
            concat_file.unlink()


@router.post("/merge-audio")
async def merge_audio_endpoint(background_tasks: BackgroundTasks, files: List[UploadFile] = File(...)):
    if len(files) < 2:
        raise HTTPException(status_code=400, detail="At least 2 audio files are required")
    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    input_paths = []
    total_size = 0
    for i, f in enumerate(files):
        p = fm.save_upload(task_id, f, str(i))
        total_size += p.stat().st_size
        input_paths.append(p)
    output_dir = fm.create_output_dir(task_id)
    output_path = output_dir / "merged.mp3"
    tm.init_tool_task(task_id, "merge-audio", files[0].filename or "audio", "audio", total_size, {"file_count": len(files)})
    background_tasks.add_task(_process_merge_audio, task_id, input_paths, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Audio Reverb ----

def _process_audio_reverb(task_id, audio_path, output_path, delay, decay):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(audio_path), "-af", f"aecho=0.8:0.88:{delay}:{decay}", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg audio-reverb failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/audio-reverb")
async def audio_reverb_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...), delay: int = 500, decay: float = 0.5):
    ext = Path(file.filename).suffix if file.filename else ".mp3"
    task_id, audio_path, output_path = _init_audio_task(file, "audio-reverb", f"reverb{ext}", {"delay": delay, "decay": decay})
    background_tasks.add_task(_process_audio_reverb, task_id, audio_path, output_path, delay, decay)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Reverse Audio ----

def _process_reverse_audio(task_id, audio_path, output_path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(audio_path), "-af", "areverse", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg reverse-audio failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/reverse-audio")
async def reverse_audio_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    ext = Path(file.filename).suffix if file.filename else ".mp3"
    task_id, audio_path, output_path = _init_audio_task(file, "reverse-audio", f"reversed{ext}", {})
    background_tasks.add_task(_process_reverse_audio, task_id, audio_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Audio Bitrate ----

def _process_audio_bitrate(task_id, audio_path, output_path, bitrate):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(audio_path), "-b:a", bitrate, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg audio-bitrate failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/audio-bitrate")
async def audio_bitrate_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...), bitrate: str = "192k"):
    task_id, audio_path, output_path = _init_audio_task(file, "audio-bitrate", "rebitrate.mp3", {"bitrate": bitrate})
    background_tasks.add_task(_process_audio_bitrate, task_id, audio_path, output_path, bitrate)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Vocal Remover ----

def _process_vocal_remover(task_id, audio_path, output_path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(audio_path), "-af", "pan=stereo|c0=c0-c1|c1=c1-c0", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg vocal-remover failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/vocal-remover")
async def vocal_remover_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    ext = Path(file.filename).suffix if file.filename else ".mp3"
    task_id, audio_path, output_path = _init_audio_task(file, "vocal-remover", f"no_vocals{ext}", {})
    background_tasks.add_task(_process_vocal_remover, task_id, audio_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Audio Visualizer ----

VISUALIZER_COLORS = {
    "amber": "0xFFBF00", "red": "0xFF0000", "green": "0x00FF00",
    "blue": "0x0000FF", "white": "0xFFFFFF", "cyan": "0x00FFFF",
    "magenta": "0xFF00FF", "yellow": "0xFFFF00", "orange": "0xFF8000",
    "purple": "0x8000FF",
}
VISUALIZER_MODES = {"wave": "line", "bar": "cline", "line": "point"}


def _process_audio_visualizer(task_id, audio_path, output_path, color, style):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        # Verify the input has an audio stream
        probe_data = ffmpeg.probe(audio_path)
        has_audio = any(s.get("codec_type") == "audio" for s in probe_data.get("streams", []))
        if not has_audio:
            raise Exception("Input file has no audio stream to visualize")
        hex_color = VISUALIZER_COLORS.get(color, "0xFFBF00")
        mode = VISUALIZER_MODES.get(style, "line")
        cmd = ["ffmpeg", "-i", str(audio_path), "-map", "0:a", "-filter_complex", f"showwaves=s=1280x720:mode={mode}:colors={hex_color}", "-c:v", "libx264", "-pix_fmt", "yuv420p", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg audio-visualizer failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_type="video", output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/audio-visualizer")
async def audio_visualizer_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...), color: str = "amber", style: str = "wave"):
    task_id, audio_path, output_path = _init_audio_task(file, "audio-visualizer", "visualizer.mp4", {"color": color, "style": style})
    tm = get_task_manager()
    tm.update(task_id, output_type="video")
    background_tasks.add_task(_process_audio_visualizer, task_id, audio_path, output_path, color, style)
    return {"task_id": task_id, "message": "Processing started"}
