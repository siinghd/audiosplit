"""Video tool endpoints: compress, trim, crop, rotate, flip, speed, etc."""

import shutil
import zipfile
from pathlib import Path
from typing import List

from fastapi import APIRouter, BackgroundTasks, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.services.task_manager import get_task_manager
from app.services.file_manager import get_file_manager, UPLOAD_DIR, OUTPUT_DIR
from app.services.ffmpeg import get_ffmpeg

router = APIRouter(prefix="/api/tools")


# ---- Helper: standard tool endpoint boilerplate ----

def _init_video_task(video: UploadFile, tool_type: str, output_name: str, params: dict, output_type: str = "video"):
    """Common init for video tool endpoints."""
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    video_path = fm.save_upload(task_id, video)
    output_dir = fm.create_output_dir(task_id)
    output_path = output_dir / output_name
    original_size = video_path.stat().st_size
    tm.init_tool_task(task_id, tool_type, video.filename or "video", output_type, original_size, params)
    return task_id, video_path, output_path


# ---- Background processing functions ----

def _process_aspect_ratio(task_id: str, video_path: Path, output_path: Path, target_ratio: str, mode: str):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 10, "processing")
        ratio_parts = target_ratio.split(":")
        target_w_ratio = int(ratio_parts[0])
        target_h_ratio = int(ratio_parts[1])
        width, height = ffmpeg.get_dimensions(video_path)
        if width == 0 or height == 0:
            raise Exception("Could not read video dimensions")

        tm.update_progress(task_id, 30, "processing")
        current_ratio = width / height
        target_ratio_val = target_w_ratio / target_h_ratio

        if mode == "crop":
            if current_ratio > target_ratio_val:
                new_w = int(height * target_ratio_val)
                new_h = height
                x_off = (width - new_w) // 2
                y_off = 0
            else:
                new_w = width
                new_h = int(width / target_ratio_val)
                x_off = 0
                y_off = (height - new_h) // 2
            new_w -= new_w % 2
            new_h -= new_h % 2
            vf = f"crop={new_w}:{new_h}:{x_off}:{y_off}"
        else:
            if current_ratio > target_ratio_val:
                new_w = width
                new_h = int(width / target_ratio_val)
            else:
                new_w = int(height * target_ratio_val)
                new_h = height
            new_w -= new_w % 2
            new_h -= new_h % 2
            vf = f"pad={new_w}:{new_h}:(ow-iw)/2:(oh-ih)/2:black"

        tm.update_progress(task_id, 50, "processing")
        if not ffmpeg.apply_video_filter(video_path, output_path, vf):
            raise Exception("FFmpeg aspect ratio change failed")
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path))
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_compress_video(task_id: str, video_path: Path, output_path: Path, crf: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        original_size = video_path.stat().st_size
        tm.update_progress(task_id, 20, "processing", original_size=original_size)
        preset = "slow" if crf > 0 else "veryslow"
        encoder = ffmpeg.get_video_encoder(preset, crf)
        cmd = ["ffmpeg", "-i", str(video_path)] + encoder + ["-c:a", "aac", "-b:a", "128k", str(output_path), "-y"]
        result = ffmpeg.run(cmd)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")
        output_size = output_path.stat().st_size
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), original_size=original_size, output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_trim_video(task_id: str, video_path: Path, output_path: Path, start_time: str, end_time: str):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        duration = float(end_time) - float(start_time)
        if not ffmpeg.trim(video_path, output_path, start_time, duration):
            raise Exception("FFmpeg trim failed")
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path))
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_crop_video(task_id: str, video_path: Path, output_path: Path, x: int, y: int, width: int, height: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        if width == 0 or height == 0:
            vid_w, vid_h = ffmpeg.get_dimensions(video_path)
            if width == 0:
                width = vid_w - x
            if height == 0:
                height = vid_h - y
        width -= width % 2
        height -= height % 2
        tm.update_progress(task_id, 50, "processing")
        vf = f"crop={width}:{height}:{x}:{y}"
        if not ffmpeg.apply_video_filter(video_path, output_path, vf):
            raise Exception("FFmpeg crop failed")
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path))
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_video_to_gif(task_id: str, video_path: Path, output_path: Path, fps: int, width: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        palette_path = output_path.parent / "palette.png"
        cmd_palette = [
            "ffmpeg", "-i", str(video_path),
            "-vf", f"fps={fps},scale={width}:-1:flags=lanczos,palettegen=stats_mode=diff",
            str(palette_path), "-y",
        ]
        result = ffmpeg.run(cmd_palette)
        if result.returncode != 0:
            raise Exception(f"FFmpeg palette error: {result.stderr}")
        tm.update_progress(task_id, 50, "processing")
        cmd_gif = [
            "ffmpeg", "-i", str(video_path), "-i", str(palette_path),
            "-lavfi", f"fps={fps},scale={width}:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle",
            str(output_path), "-y",
        ]
        result = ffmpeg.run(cmd_gif)
        if result.returncode != 0:
            raise Exception(f"FFmpeg GIF error: {result.stderr}")
        palette_path.unlink(missing_ok=True)
        output_size = output_path.stat().st_size
        original_size = video_path.stat().st_size
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_type="image", original_size=original_size, output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_rotate_video(task_id: str, video_path: Path, output_path: Path, rotation: str):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        if rotation == "90":
            vf = "transpose=1"
        elif rotation == "180":
            vf = "transpose=1,transpose=1"
        elif rotation == "270":
            vf = "transpose=2"
        else:
            vf = "transpose=1"
        if not ffmpeg.apply_video_filter(video_path, output_path, vf):
            raise Exception("FFmpeg rotate failed")
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path))
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_video_speed(task_id: str, video_path: Path, output_path: Path, speed: float):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        video_filter = f"setpts=PTS/{speed}"
        if speed <= 0.5:
            audio_filter = f"atempo=0.5,atempo={speed / 0.5}"
        elif speed >= 2.0:
            audio_filter = f"atempo=2.0,atempo={speed / 2.0}"
        else:
            audio_filter = f"atempo={speed}"
        encoder = ffmpeg.get_video_encoder()
        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", video_filter, "-af", audio_filter,
        ] + encoder + [str(output_path), "-y"]
        result = ffmpeg.run(cmd)
        if result.returncode != 0:
            raise Exception(f"FFmpeg speed error: {result.stderr}")
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path))
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_convert_format(task_id: str, video_path: Path, output_path: Path, target_format: str):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        original_size = video_path.stat().st_size
        tm.update_progress(task_id, 20, "processing", original_size=original_size)

        format_cmds = {
            "mp4": ["-c:v", "libx264", "-preset", "fast", "-crf", "18", "-c:a", "aac", "-b:a", "192k"],
            "webm": ["-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-c:a", "libopus", "-b:a", "128k"],
            "mov": ["-c:v", "libx264", "-preset", "fast", "-crf", "18", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"],
            "avi": ["-c:v", "libxvid", "-q:v", "4", "-c:a", "libmp3lame", "-b:a", "192k"],
            "mkv": ["-c:v", "libx264", "-preset", "fast", "-crf", "18", "-c:a", "copy"],
        }
        args = format_cmds.get(target_format, format_cmds["mp4"])
        cmd = ["ffmpeg", "-i", str(video_path)] + args + [str(output_path), "-y"]
        result = ffmpeg.run(cmd)
        if result.returncode != 0:
            raise Exception(f"FFmpeg convert error: {result.stderr}")
        output_size = output_path.stat().st_size
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), original_size=original_size, output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_flip_video(task_id: str, video_path: Path, output_path: Path, direction: str):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        vf = "hflip" if direction == "horizontal" else "vflip"
        cmd = ["ffmpeg", "-i", str(video_path), "-vf", vf, "-c:a", "copy", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg flip failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_reverse_video(task_id: str, video_path: Path, output_path: Path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(video_path), "-vf", "reverse", "-af", "areverse", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg reverse failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_watermark(task_id: str, video_path: Path, output_path: Path, text: str, position: str, font_size: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        positions = {
            "top-left": "x=10:y=10",
            "top-right": "x=w-tw-10:y=10",
            "bottom-left": "x=10:y=h-th-10",
            "bottom-right": "x=w-tw-10:y=h-th-10",
            "center": "x=(w-tw)/2:y=(h-th)/2",
        }
        pos = positions.get(position, positions["bottom-right"])
        escaped_text = text.replace("'", "'\\''").replace(":", "\\:")
        vf = f"drawtext=text='{escaped_text}':fontsize={font_size}:fontcolor=white:borderw=2:bordercolor=black:{pos}"
        cmd = ["ffmpeg", "-i", str(video_path), "-vf", vf, "-c:a", "copy", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg watermark failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_resize_video(task_id: str, video_path: Path, output_path: Path, width: int, height: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        if width == -1:
            scale = f"scale=-2:{height}"
        elif height == -1:
            scale = f"scale={width}:-2"
        else:
            scale = f"scale={width}:{height}"
        cmd = ["ffmpeg", "-i", str(video_path), "-vf", scale, "-c:a", "copy", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg resize failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_loop_video(task_id: str, video_path: Path, output_path: Path, loops: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-stream_loop", str(loops - 1), "-i", str(video_path), "-c", "copy", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg loop failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_mute_video(task_id: str, video_path: Path, output_path: Path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(video_path), "-c:v", "copy", "-an", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg mute failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_video_filter(task_id: str, video_path: Path, output_path: Path, filter_type: str):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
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
        cmd = ["ffmpeg", "-i", str(video_path), "-vf", vf, "-c:a", "copy", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg filter failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_extract_frame(task_id: str, video_path: Path, output_path: Path, timestamp: float):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(video_path), "-ss", str(timestamp), "-vframes", "1", "-q:v", "2", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg extract frame failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_type="image", output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_boomerang(task_id: str, video_path: Path, output_path: Path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-filter_complex", "[0:v]reverse,fifo[r];[0:v][r]concat=n=2:v=1[v];[0:a]areverse,afifo[ra];[0:a][ra]concat=n=2:v=0:a=1[a]",
            "-map", "[v]", "-map", "[a]",
            str(output_path), "-y",
        ]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg boomerang failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_fade(task_id: str, video_path: Path, output_path: Path, fade_in: float, fade_out: float, duration: float):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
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

        cmd = ["ffmpeg", "-i", str(video_path), "-vf", vf, "-af", af, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg fade failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_add_audio(task_id: str, video_path: Path, audio_path: Path, output_path: Path, replace: bool):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        if replace:
            cmd = [
                "ffmpeg", "-i", str(video_path), "-i", str(audio_path),
                "-c:v", "copy", "-map", "0:v:0", "-map", "1:a:0", "-shortest",
                str(output_path), "-y",
            ]
        else:
            cmd = [
                "ffmpeg", "-i", str(video_path), "-i", str(audio_path),
                "-filter_complex", "[0:a][1:a]amix=inputs=2:duration=shortest",
                "-c:v", "copy",
                str(output_path), "-y",
            ]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg add audio failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)
        audio_path.unlink(missing_ok=True)


def _process_remove_background_video(task_id: str, video_path: Path, output_path: Path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        from rembg import remove
        from PIL import Image

        tm.update_progress(task_id, 5, "processing")
        frames_dir = output_path.parent / "frames"
        frames_out_dir = output_path.parent / "frames_out"
        frames_dir.mkdir(exist_ok=True)
        frames_out_dir.mkdir(exist_ok=True)

        ffmpeg.run(["ffmpeg", "-i", str(video_path), "-vf", "fps=30", str(frames_dir / "frame_%05d.png"), "-y"])
        tm.update_progress(task_id, 20, "processing")

        frame_files = sorted(frames_dir.glob("frame_*.png"))
        total_frames = len(frame_files)
        if total_frames == 0:
            raise Exception("No frames extracted from video")

        for i, frame_path in enumerate(frame_files):
            input_image = Image.open(frame_path)
            output_image = remove(input_image)
            output_image.save(frames_out_dir / frame_path.name, "PNG")
            progress = 20 + int((i / total_frames) * 70)
            tm.update_progress(task_id, progress, "processing")

        tm.update_progress(task_id, 90, "processing")

        import subprocess
        fps_cmd = ["ffprobe", "-v", "error", "-select_streams", "v:0",
                   "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", str(video_path)]
        fps_result = subprocess.run(fps_cmd, capture_output=True, text=True)
        fps = fps_result.stdout.strip()
        if "/" in fps:
            num, den = fps.split("/")
            fps = str(int(int(num) / int(den)))
        fps = fps or "30"

        ffmpeg.run([
            "ffmpeg", "-framerate", fps,
            "-i", str(frames_out_dir / "frame_%05d.png"),
            "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0",
            str(output_path), "-y",
        ])

        shutil.rmtree(frames_dir, ignore_errors=True)
        shutil.rmtree(frames_out_dir, ignore_errors=True)

        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


# ---- New feature processing functions ----

def _process_merge_videos(task_id: str, video_paths: list, output_path: Path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        if not ffmpeg.concat([Path(p) for p in video_paths], output_path):
            raise Exception("FFmpeg concat failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        for p in video_paths:
            Path(p).unlink(missing_ok=True)


def _process_stabilize_video(task_id: str, video_path: Path, output_path: Path, shakiness: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 10, "processing")
        transforms_file = output_path.parent / "transforms.trf"

        # Pass 1: Detect motion
        cmd1 = [
            "ffmpeg", "-i", str(video_path),
            "-vf", f"vidstabdetect=shakiness={shakiness}:accuracy=15:result={transforms_file}",
            "-f", "null", "-",
        ]
        result = ffmpeg.run(cmd1)
        if result.returncode != 0:
            raise Exception("Stabilization detection failed")

        tm.update_progress(task_id, 50, "processing")

        # Pass 2: Apply stabilization
        cmd2 = [
            "ffmpeg", "-i", str(video_path),
            "-vf", f"vidstabtransform=input={transforms_file}:smoothing=10,unsharp=5:5:0.8:3:3:0.4",
        ] + ffmpeg.get_video_encoder() + ["-c:a", "copy", str(output_path), "-y"]
        result = ffmpeg.run(cmd2)
        if result.returncode != 0:
            raise Exception("Stabilization transform failed")

        transforms_file.unlink(missing_ok=True)
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_extract_subtitles(task_id: str, video_path: Path, output_path: Path, stream_index: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-map", f"0:s:{stream_index}", str(output_path), "-y",
        ]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg subtitle extraction failed - no subtitles found")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_type="text", output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_burn_subtitles(task_id: str, video_path: Path, subtitle_path: Path, output_path: Path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        # Escape path for ffmpeg filter
        sub_path_escaped = str(subtitle_path).replace("\\", "/").replace(":", "\\:")
        vf = f"subtitles='{sub_path_escaped}'"
        cmd = ["ffmpeg", "-i", str(video_path), "-vf", vf] + ffmpeg.get_video_encoder() + ["-c:a", "copy", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg burn subtitles failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)
        subtitle_path.unlink(missing_ok=True)


def _process_thumbnails(task_id: str, video_path: Path, output_dir: Path, count: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        duration = ffmpeg.get_duration(video_path)
        if duration <= 0:
            raise Exception("Could not determine video duration")

        thumbs_dir = output_dir / "thumbs"
        thumbs_dir.mkdir(exist_ok=True)

        interval = duration / (count + 1)
        for i in range(count):
            timestamp = interval * (i + 1)
            thumb_path = thumbs_dir / f"thumb_{i + 1:03d}.jpg"
            ffmpeg.run([
                "ffmpeg", "-i", str(video_path), "-ss", str(timestamp),
                "-vframes", "1", "-q:v", "2", str(thumb_path), "-y",
            ])
            progress = 20 + int(((i + 1) / count) * 70)
            tm.update_progress(task_id, progress, "processing")

        # Create zip of thumbnails
        import zipfile, io
        zip_path = output_dir / "thumbnails.zip"
        with zipfile.ZipFile(zip_path, "w") as zf:
            for thumb in sorted(thumbs_dir.glob("thumb_*.jpg")):
                zf.write(thumb, thumb.name)

        output_size = zip_path.stat().st_size
        tm.update_progress(task_id, 100, "completed", output_file=str(zip_path), output_type="archive", output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_color_correct(task_id: str, video_path: Path, output_path: Path, brightness: float, contrast: float, saturation: float):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        vf = f"eq=brightness={brightness}:contrast={contrast}:saturation={saturation}"
        if not ffmpeg.apply_video_filter(video_path, output_path, vf):
            raise Exception("FFmpeg color correction failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_contact_sheet(task_id: str, video_path: Path, output_path: Path, cols: int, rows: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        duration = ffmpeg.get_duration(video_path)
        total = cols * rows
        interval = duration / (total + 1)
        # Use select filter to pick frames then tile them
        select_expr = "+".join([f"eq(n\\,{int(interval * (i + 1) * 30)})" for i in range(total)])
        vf = f"select='{select_expr}',scale=320:-1,tile={cols}x{rows}"
        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", vf, "-frames:v", "1", "-q:v", "2",
            str(output_path), "-y", "-vsync", "vfr",
        ]
        if not ffmpeg.run_check(cmd):
            # Fallback: simpler approach with fps
            fps = total / duration if duration > 0 else 1
            vf_simple = f"fps={fps},scale=320:-1,tile={cols}x{rows}"
            cmd2 = [
                "ffmpeg", "-i", str(video_path),
                "-vf", vf_simple, "-frames:v", "1", "-q:v", "2",
                str(output_path), "-y",
            ]
            if not ffmpeg.run_check(cmd2):
                raise Exception("FFmpeg contact sheet failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_type="image", output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        video_path.unlink(missing_ok=True)


def _process_pip(task_id: str, main_video_path: Path, overlay_path: Path, output_path: Path, x: int, y: int, scale: float):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        filter_complex = f"[1:v]scale=iw*{scale}:ih*{scale}[pip];[0:v][pip]overlay={x}:{y}"
        cmd = [
            "ffmpeg", "-i", str(main_video_path), "-i", str(overlay_path),
            "-filter_complex", filter_complex,
        ] + ffmpeg.get_video_encoder() + ["-c:a", "copy", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg PiP overlay failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        main_video_path.unlink(missing_ok=True)
        overlay_path.unlink(missing_ok=True)


# ---- API Endpoints ----

@router.post("/aspect-ratio")
async def change_aspect_ratio(background_tasks: BackgroundTasks, video: UploadFile = File(...), target_ratio: str = "9:16", mode: str = "crop"):
    task_id, video_path, output_path = _init_video_task(video, "aspect-ratio", f"aspect_{target_ratio.replace(':', 'x')}_{mode}.mp4", {"target_ratio": target_ratio, "mode": mode})
    background_tasks.add_task(_process_aspect_ratio, task_id, video_path, output_path, target_ratio, mode)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/compress-video")
async def compress_video_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), crf: int = 23):
    crf = max(0, min(51, crf))
    task_id, video_path, output_path = _init_video_task(video, "compress-video", "compressed.mp4", {"crf": crf})
    background_tasks.add_task(_process_compress_video, task_id, video_path, output_path, crf)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/trim-video")
async def trim_video_lossless(background_tasks: BackgroundTasks, video: UploadFile = File(...), start_time: str = "0", end_time: str = "10"):
    task_id, video_path, output_path = _init_video_task(video, "trim-video", "trimmed.mp4", {"start_time": start_time, "end_time": end_time})
    background_tasks.add_task(_process_trim_video, task_id, video_path, output_path, start_time, end_time)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/crop-video")
async def crop_video(background_tasks: BackgroundTasks, video: UploadFile = File(...), x: int = 0, y: int = 0, width: int = 0, height: int = 0):
    task_id, video_path, output_path = _init_video_task(video, "crop-video", "cropped.mp4", {"x": x, "y": y, "width": width, "height": height})
    background_tasks.add_task(_process_crop_video, task_id, video_path, output_path, x, y, width, height)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/video-to-gif")
async def video_to_gif_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), fps: int = 10, width: int = 480):
    task_id, video_path, output_path = _init_video_task(video, "video-to-gif", "output.gif", {"fps": fps, "width": width}, "image")
    background_tasks.add_task(_process_video_to_gif, task_id, video_path, output_path, fps, width)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/rotate-video")
async def rotate_video_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), rotation: str = "90"):
    task_id, video_path, output_path = _init_video_task(video, "rotate-video", f"rotated_{rotation}.mp4", {"rotation": rotation})
    background_tasks.add_task(_process_rotate_video, task_id, video_path, output_path, rotation)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/video-speed")
async def video_speed_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), speed: float = 2.0):
    speed = max(0.25, min(4.0, speed))
    task_id, video_path, output_path = _init_video_task(video, "video-speed", f"speed_{speed}x.mp4", {"speed": speed})
    background_tasks.add_task(_process_video_speed, task_id, video_path, output_path, speed)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/convert-format")
async def convert_format_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), format: str = "mp4"):
    valid_formats = ["mp4", "webm", "mov", "avi", "mkv"]
    if format not in valid_formats:
        format = "mp4"
    task_id, video_path, output_path = _init_video_task(video, "convert-format", f"converted.{format}", {"format": format})
    background_tasks.add_task(_process_convert_format, task_id, video_path, output_path, format)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/flip-video")
async def flip_video_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), direction: str = "horizontal"):
    if direction not in ["horizontal", "vertical"]:
        direction = "horizontal"
    task_id, video_path, output_path = _init_video_task(video, "flip-video", f"flipped_{direction}.mp4", {"direction": direction})
    background_tasks.add_task(_process_flip_video, task_id, video_path, output_path, direction)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/reverse-video")
async def reverse_video_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...)):
    task_id, video_path, output_path = _init_video_task(video, "reverse-video", "reversed.mp4", {})
    background_tasks.add_task(_process_reverse_video, task_id, video_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/watermark")
async def watermark_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), text: str = "MediaTools", position: str = "bottom-right", font_size: int = 24):
    task_id, video_path, output_path = _init_video_task(video, "watermark", "watermarked.mp4", {"text": text, "position": position, "font_size": font_size})
    background_tasks.add_task(_process_watermark, task_id, video_path, output_path, text, position, font_size)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/resize-video")
async def resize_video_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), width: int = 1280, height: int = 720):
    task_id, video_path, output_path = _init_video_task(video, "resize-video", f"resized_{width}x{height}.mp4", {"width": width, "height": height})
    background_tasks.add_task(_process_resize_video, task_id, video_path, output_path, width, height)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/loop-video")
async def loop_video_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), loops: int = 2):
    loops = max(2, min(10, loops))
    task_id, video_path, output_path = _init_video_task(video, "loop-video", f"looped_{loops}x.mp4", {"loops": loops})
    background_tasks.add_task(_process_loop_video, task_id, video_path, output_path, loops)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/mute-video")
async def mute_video_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...)):
    task_id, video_path, output_path = _init_video_task(video, "mute-video", "muted.mp4", {})
    background_tasks.add_task(_process_mute_video, task_id, video_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/video-filter")
async def video_filter_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), filter_type: str = "grayscale"):
    valid_filters = ["grayscale", "sepia", "negative", "blur", "sharpen", "vintage", "vignette", "mirror"]
    if filter_type not in valid_filters:
        filter_type = "grayscale"
    task_id, video_path, output_path = _init_video_task(video, "video-filter", f"filtered_{filter_type}.mp4", {"filter": filter_type})
    background_tasks.add_task(_process_video_filter, task_id, video_path, output_path, filter_type)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/extract-frame")
async def extract_frame_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), timestamp: float = 0):
    task_id, video_path, output_path = _init_video_task(video, "extract-frame", "frame.jpg", {"timestamp": timestamp}, "image")
    background_tasks.add_task(_process_extract_frame, task_id, video_path, output_path, timestamp)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/adjust-volume")
async def adjust_volume_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), volume: float = 1.5):
    volume = max(0, min(5, volume))
    task_id, video_path, output_path = _init_video_task(video, "adjust-volume", "volume_adjusted.mp4", {"volume": volume})

    def _process(tid, vp, op, vol):
        tm = get_task_manager()
        ffmpeg = get_ffmpeg()
        try:
            tm.update_progress(tid, 20, "processing")
            cmd = ["ffmpeg", "-i", str(vp), "-af", f"volume={vol}", "-c:v", "copy", str(op), "-y"]
            if not ffmpeg.run_check(cmd):
                raise Exception("FFmpeg volume adjust failed")
            os = op.stat().st_size if op.exists() else 0
            tm.update_progress(tid, 100, "completed", output_file=str(op), output_size=os)
        except Exception as e:
            tm.update_progress(tid, 0, "failed", error=str(e))
        finally:
            vp.unlink(missing_ok=True)

    background_tasks.add_task(_process, task_id, video_path, output_path, volume)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/boomerang")
async def boomerang_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...)):
    task_id, video_path, output_path = _init_video_task(video, "boomerang", "boomerang.mp4", {})
    background_tasks.add_task(_process_boomerang, task_id, video_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/fade")
async def fade_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), fade_in: float = 1.0, fade_out: float = 1.0):
    task_id, video_path, output_path = _init_video_task(video, "fade", "faded.mp4", {"fade_in": fade_in, "fade_out": fade_out})
    ffmpeg = get_ffmpeg()
    duration = ffmpeg.get_duration(video_path)
    background_tasks.add_task(_process_fade, task_id, video_path, output_path, fade_in, fade_out, duration)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/add-audio")
async def add_audio_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), audio: UploadFile = File(...), replace: bool = True):
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="First file must be a video")
    audio_type = audio.content_type or ""
    if not audio_type.startswith("audio/"):
        raise HTTPException(status_code=400, detail="Second file must be audio")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    video_path = fm.save_upload(task_id, video, "video")
    audio_path = fm.save_upload(task_id, audio, "audio")
    output_dir = fm.create_output_dir(task_id)
    output_path = output_dir / "with_audio.mp4"
    original_size = video_path.stat().st_size
    tm.init_tool_task(task_id, "add-audio", video.filename or "video", "video", original_size, {"replace": replace})
    background_tasks.add_task(_process_add_audio, task_id, video_path, audio_path, output_path, replace)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/remove-background")
async def remove_background_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    content_type = file.content_type or ""
    is_image = content_type.startswith("image/")
    is_video = content_type.startswith("video/")
    if not is_image and not is_video:
        raise HTTPException(status_code=400, detail="File must be an image or video")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    input_path = fm.save_upload(task_id, file)
    output_dir = fm.create_output_dir(task_id)
    original_size = input_path.stat().st_size

    if is_image:
        output_path = output_dir / "transparent.png"
        tm.init_tool_task(task_id, "remove-background", file.filename or "file", "image", original_size, {"media_type": "image"})

        def _process_remove_bg_image(tid, inp, outp):
            tmgr = get_task_manager()
            try:
                from rembg import remove
                from PIL import Image
                tmgr.update_progress(tid, 20, "processing")
                input_image = Image.open(inp)
                tmgr.update_progress(tid, 40, "processing")
                output_image = remove(input_image)
                tmgr.update_progress(tid, 80, "processing")
                output_image.save(outp, "PNG")
                out_size = outp.stat().st_size if outp.exists() else 0
                tmgr.update_progress(tid, 100, "completed", output_file=str(outp), output_size=out_size)
            except Exception as e:
                tmgr.update_progress(tid, 0, "failed", error=str(e))
            finally:
                inp.unlink(missing_ok=True)

        background_tasks.add_task(_process_remove_bg_image, task_id, input_path, output_path)
    else:
        output_path = output_dir / "transparent.webm"
        tm.init_tool_task(task_id, "remove-background", file.filename or "file", "video", original_size, {"media_type": "video"})
        background_tasks.add_task(_process_remove_background_video, task_id, input_path, output_path)

    return {"task_id": task_id, "message": "Processing started"}


# ---- Video info & temp endpoints ----

@router.post("/video-info")
async def get_video_info(video: UploadFile = File(...)):
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    fm = get_file_manager()
    ffmpeg = get_ffmpeg()
    task_id = fm.generate_task_id()
    video_path = fm.save_upload(task_id, video)

    width, height = ffmpeg.get_dimensions(video_path)
    duration = ffmpeg.get_duration(video_path)
    video_path.unlink(missing_ok=True)

    return {
        "width": width,
        "height": height,
        "duration": duration,
        "aspect_ratio": f"{width}:{height}" if height > 0 else "unknown",
    }


@router.post("/upload-temp")
async def upload_temp_video(video: UploadFile = File(...)):
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    fm = get_file_manager()
    ffmpeg = get_ffmpeg()
    import uuid
    temp_id = str(uuid.uuid4())
    video_path = UPLOAD_DIR / f"temp_{temp_id}_{video.filename}"
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(video.file, buffer)

    width, height = ffmpeg.get_dimensions(video_path)
    duration = ffmpeg.get_duration(video_path)

    return {
        "temp_id": temp_id,
        "filename": video.filename,
        "path": str(video_path),
        "width": width,
        "height": height,
        "duration": duration,
    }


@router.get("/temp-video/{temp_id}")
async def serve_temp_video(temp_id: str):
    for f in UPLOAD_DIR.glob(f"temp_{temp_id}_*"):
        return FileResponse(path=f, media_type="video/mp4")
    raise HTTPException(status_code=404, detail="Temp video not found")


@router.post("/process-temp/{temp_id}")
async def process_temp_video(
    temp_id: str,
    background_tasks: BackgroundTasks,
    tool_type: str = "trim",
    start_time: str = "0",
    end_time: str = "10",
    x: int = 0, y: int = 0, width: int = 0, height: int = 0,
    target_ratio: str = "9:16", mode: str = "crop",
):
    video_path = None
    original_filename = "video.mp4"
    for f in UPLOAD_DIR.glob(f"temp_{temp_id}_*"):
        video_path = f
        original_filename = f.name.replace(f"temp_{temp_id}_", "")
        break
    if not video_path or not video_path.exists():
        raise HTTPException(status_code=404, detail="Temp video not found")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    output_dir = fm.create_output_dir(task_id)

    if tool_type == "trim":
        output_path = output_dir / "trimmed.mp4"
        tm.init_tool_task(task_id, "trim-video", original_filename, "video", params={"start_time": start_time, "end_time": end_time})
        background_tasks.add_task(_process_trim_video, task_id, video_path, output_path, start_time, end_time)
    elif tool_type == "crop":
        output_path = output_dir / "cropped.mp4"
        tm.init_tool_task(task_id, "crop-video", original_filename, "video", params={"x": x, "y": y, "width": width, "height": height})
        background_tasks.add_task(_process_crop_video, task_id, video_path, output_path, x, y, width, height)
    elif tool_type == "aspect":
        output_path = output_dir / f"aspect_{target_ratio.replace(':', 'x')}_{mode}.mp4"
        tm.init_tool_task(task_id, "aspect-ratio", original_filename, "video", params={"target_ratio": target_ratio, "mode": mode})
        background_tasks.add_task(_process_aspect_ratio, task_id, video_path, output_path, target_ratio, mode)
    else:
        raise HTTPException(status_code=400, detail="Invalid tool type")

    return {"task_id": task_id, "message": "Processing started"}


# ---- New feature endpoints ----

@router.post("/merge-videos")
async def merge_videos_endpoint(background_tasks: BackgroundTasks, videos: list[UploadFile] = File(...)):
    if len(videos) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 videos to merge")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    output_dir = fm.create_output_dir(task_id)
    output_path = output_dir / "merged.mp4"

    video_paths = []
    for i, video in enumerate(videos):
        vp = fm.save_upload(task_id, video, f"part{i}")
        video_paths.append(str(vp))

    tm.init_tool_task(task_id, "merge-videos", f"{len(videos)} videos", "video", params={"count": len(videos)})
    background_tasks.add_task(_process_merge_videos, task_id, video_paths, output_path)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/stabilize-video")
async def stabilize_video_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), shakiness: int = 5):
    shakiness = max(1, min(10, shakiness))
    task_id, video_path, output_path = _init_video_task(video, "stabilize-video", "stabilized.mp4", {"shakiness": shakiness})
    background_tasks.add_task(_process_stabilize_video, task_id, video_path, output_path, shakiness)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/extract-subtitles")
async def extract_subtitles_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), stream_index: int = 0):
    task_id, video_path, output_path = _init_video_task(video, "extract-subtitles", "subtitles.srt", {"stream_index": stream_index}, "text")
    background_tasks.add_task(_process_extract_subtitles, task_id, video_path, output_path, stream_index)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/burn-subtitles")
async def burn_subtitles_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), subtitles: UploadFile = File(...)):
    if not video.content_type or not video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="First file must be a video")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    video_path = fm.save_upload(task_id, video, "video")
    subtitle_path = fm.save_upload(task_id, subtitles, "subs")
    output_dir = fm.create_output_dir(task_id)
    output_path = output_dir / "subtitled.mp4"
    original_size = video_path.stat().st_size
    tm.init_tool_task(task_id, "burn-subtitles", video.filename or "video", "video", original_size, {})
    background_tasks.add_task(_process_burn_subtitles, task_id, video_path, subtitle_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/thumbnails")
async def thumbnails_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), count: int = 9):
    count = max(1, min(25, count))
    task_id, video_path, _ = _init_video_task(video, "thumbnails", "thumbnails.zip", {"count": count}, "archive")
    output_dir = OUTPUT_DIR / task_id
    background_tasks.add_task(_process_thumbnails, task_id, video_path, output_dir, count)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/color-correct")
async def color_correct_endpoint(
    background_tasks: BackgroundTasks,
    video: UploadFile = File(...),
    brightness: float = 0.0,
    contrast: float = 1.0,
    saturation: float = 1.0,
):
    brightness = max(-1.0, min(1.0, brightness))
    contrast = max(0.0, min(3.0, contrast))
    saturation = max(0.0, min(3.0, saturation))
    task_id, video_path, output_path = _init_video_task(video, "color-correct", "color_corrected.mp4", {"brightness": brightness, "contrast": contrast, "saturation": saturation})
    background_tasks.add_task(_process_color_correct, task_id, video_path, output_path, brightness, contrast, saturation)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/contact-sheet")
async def contact_sheet_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), cols: int = 4, rows: int = 4):
    cols = max(1, min(8, cols))
    rows = max(1, min(8, rows))
    task_id, video_path, output_path = _init_video_task(video, "contact-sheet", "contact_sheet.jpg", {"cols": cols, "rows": rows}, "image")
    background_tasks.add_task(_process_contact_sheet, task_id, video_path, output_path, cols, rows)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/pip")
async def pip_endpoint(
    background_tasks: BackgroundTasks,
    main_video: UploadFile = File(...),
    overlay: UploadFile = File(...),
    x: int = 10,
    y: int = 10,
    scale: float = 0.25,
):
    if not main_video.content_type or not main_video.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="Main file must be a video")
    if not overlay.content_type or not overlay.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="Overlay file must be a video")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    main_path = fm.save_upload(task_id, main_video, "main")
    overlay_path = fm.save_upload(task_id, overlay, "overlay")
    output_dir = fm.create_output_dir(task_id)
    output_path = output_dir / "pip.mp4"
    original_size = main_path.stat().st_size
    scale = max(0.1, min(1.0, scale))
    tm.init_tool_task(task_id, "pip", main_video.filename or "video", "video", original_size, {"x": x, "y": y, "scale": scale})
    background_tasks.add_task(_process_pip, task_id, main_path, overlay_path, output_path, x, y, scale)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/media-info")
async def media_info_endpoint(file: UploadFile = File(...)):
    """Get comprehensive media information."""
    fm = get_file_manager()
    ffmpeg = get_ffmpeg()
    task_id = fm.generate_task_id()
    file_path = fm.save_upload(task_id, file)
    info = ffmpeg.get_full_info(file_path)
    file_path.unlink(missing_ok=True)
    return info


# ---- Split / FPS / Deinterlace / Bitrate / Green-screen / Text-overlay / Snapshot ----

def _process_split_video(task_id, video_path, output_dir, segments):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 10, "processing")
        duration = ffmpeg.get_duration(video_path)
        if duration <= 0:
            raise Exception("Could not determine video duration")
        segment_duration = duration / segments
        tm.update_progress(task_id, 30, "processing")
        segment_files = []
        for i in range(segments):
            start = i * segment_duration
            seg_path = output_dir / f"segment_{i+1}.mp4"
            cmd = ["ffmpeg", "-i", str(video_path), "-ss", str(start), "-t", str(segment_duration), "-c", "copy", str(seg_path), "-y"]
            result = ffmpeg.run(cmd)
            if result.returncode != 0:
                # retry with re-encode
                cmd = ["ffmpeg", "-i", str(video_path), "-ss", str(start), "-t", str(segment_duration), str(seg_path), "-y"]
                ffmpeg.run(cmd)
            if seg_path.exists():
                segment_files.append(seg_path)
        tm.update_progress(task_id, 70, "processing")
        zip_path = output_dir / "segments.zip"
        with zipfile.ZipFile(zip_path, 'w') as zf:
            for sf in segment_files:
                zf.write(sf, sf.name)
        output_size = zip_path.stat().st_size
        tm.update_progress(task_id, 100, "completed", output_file=str(zip_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/split-video")
async def split_video_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), segments: int = 2):
    if segments < 2:
        raise HTTPException(status_code=400, detail="Segments must be at least 2")
    segments = min(segments, 10)
    task_id, video_path, _ = _init_video_task(video, "split-video", "segments.zip", {"segments": segments})
    output_dir = get_file_manager().create_output_dir(task_id)
    background_tasks.add_task(_process_split_video, task_id, video_path, output_dir, segments)
    return {"task_id": task_id, "message": "Processing started"}


def _process_change_fps(task_id, video_path, output_path, fps):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(video_path), "-filter:v", f"fps={fps}", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg change-fps failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/change-fps")
async def change_fps_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), fps: int = 30):
    fps = max(1, min(120, fps))
    task_id, video_path, output_path = _init_video_task(video, "change-fps", "fps_changed.mp4", {"fps": fps})
    background_tasks.add_task(_process_change_fps, task_id, video_path, output_path, fps)
    return {"task_id": task_id, "message": "Processing started"}


def _process_deinterlace(task_id, video_path, output_path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(video_path), "-vf", "yadif", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg deinterlace failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/deinterlace")
async def deinterlace_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...)):
    task_id, video_path, output_path = _init_video_task(video, "deinterlace", "deinterlaced.mp4", {})
    background_tasks.add_task(_process_deinterlace, task_id, video_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


def _process_change_bitrate(task_id, video_path, output_path, bitrate):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(video_path), "-b:v", bitrate, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg change-bitrate failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/change-bitrate")
async def change_bitrate_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), bitrate: str = "2M"):
    task_id, video_path, output_path = _init_video_task(video, "change-bitrate", "bitrate_changed.mp4", {"bitrate": bitrate})
    background_tasks.add_task(_process_change_bitrate, task_id, video_path, output_path, bitrate)
    return {"task_id": task_id, "message": "Processing started"}


def _process_green_screen(task_id, video_path, output_path, color, similarity, blend):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(video_path), "-vf", f"chromakey={color}:{similarity}:{blend}", "-c:v", "libvpx-vp9", "-auto-alt-ref", "0", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg green-screen failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/green-screen")
async def green_screen_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), color: str = "0x00FF00", similarity: float = 0.3, blend: float = 0.1):
    task_id, video_path, output_path = _init_video_task(video, "green-screen", "chromakey.webm", {"color": color, "similarity": similarity, "blend": blend})
    background_tasks.add_task(_process_green_screen, task_id, video_path, output_path, color, similarity, blend)
    return {"task_id": task_id, "message": "Processing started"}


def _process_text_overlay(task_id, video_path, output_path, text, fontsize, x, y, color):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        safe_text = text.replace("'", "\\'").replace(":", "\\:")
        cmd = ["ffmpeg", "-i", str(video_path), "-vf", f"drawtext=text='{safe_text}':fontsize={fontsize}:fontcolor={color}:x={x}:y={y}", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg text-overlay failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/text-overlay")
async def text_overlay_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), text: str = "Sample Text", fontsize: int = 48, x: str = "(w-text_w)/2", y: str = "(h-text_h)/2", color: str = "white"):
    task_id, video_path, output_path = _init_video_task(video, "text-overlay", "text_overlay.mp4", {"text": text, "fontsize": fontsize, "x": x, "y": y, "color": color})
    background_tasks.add_task(_process_text_overlay, task_id, video_path, output_path, text, fontsize, x, y, color)
    return {"task_id": task_id, "message": "Processing started"}


def _process_video_snapshot(task_id, video_path, output_path, timestamp):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(video_path), "-ss", str(timestamp), "-frames:v", "1", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg video-snapshot failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/video-snapshot")
async def video_snapshot_endpoint(background_tasks: BackgroundTasks, video: UploadFile = File(...), timestamp: float = 0):
    task_id, video_path, output_path = _init_video_task(video, "video-snapshot", "snapshot.png", {"timestamp": timestamp}, "image")
    background_tasks.add_task(_process_video_snapshot, task_id, video_path, output_path, timestamp)
    return {"task_id": task_id, "message": "Processing started"}
