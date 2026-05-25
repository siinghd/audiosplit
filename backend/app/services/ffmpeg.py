"""Centralized FFmpeg/ffprobe wrapper service."""

import json
import logging
import subprocess
from pathlib import Path
from typing import List, Optional, Tuple

logger = logging.getLogger(__name__)


class FFmpegService:
    """Wraps all FFmpeg/ffprobe operations."""

    def __init__(self):
        self._gpu_available: Optional[bool] = None

    @property
    def gpu_available(self) -> bool:
        """Check if NVENC GPU encoding is available."""
        if self._gpu_available is None:
            try:
                result = subprocess.run(
                    ["ffmpeg", "-hide_banner", "-encoders"],
                    capture_output=True, text=True, timeout=10,
                )
                self._gpu_available = "h264_nvenc" in result.stdout
            except Exception:
                self._gpu_available = False
        return self._gpu_available

    def run(self, cmd: List[str], timeout: int = 600) -> subprocess.CompletedProcess:
        """Run an FFmpeg command and return the result."""
        logger.info("FFmpeg cmd: %s", " ".join(cmd))
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        if result.returncode != 0:
            logger.error("FFmpeg stderr: %s", result.stderr[-500:] if result.stderr else "")
        return result

    def run_check(self, cmd: List[str], timeout: int = 600) -> bool:
        """Run FFmpeg and return success boolean."""
        result = self.run(cmd, timeout=timeout)
        return result.returncode == 0

    def probe(self, file_path: Path) -> dict:
        """Run ffprobe and return parsed JSON."""
        cmd = [
            "ffprobe", "-v", "quiet", "-print_format", "json",
            "-show_format", "-show_streams", str(file_path),
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if result.returncode == 0:
            return json.loads(result.stdout)
        return {}

    def get_duration(self, file_path: Path) -> float:
        """Get media duration in seconds."""
        data = self.probe(file_path)
        return float(data.get("format", {}).get("duration", 0))

    def get_dimensions(self, file_path: Path) -> Tuple[int, int]:
        """Get video width and height."""
        cmd = [
            "ffprobe", "-v", "quiet", "-print_format", "json",
            "-show_streams", "-select_streams", "v:0", str(file_path),
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if result.returncode == 0:
            data = json.loads(result.stdout)
            streams = data.get("streams", [])
            if streams:
                return streams[0].get("width", 0), streams[0].get("height", 0)
        return 0, 0

    def get_full_info(self, file_path: Path) -> dict:
        """Get comprehensive media information."""
        data = self.probe(file_path)
        info = {
            "width": 0,
            "height": 0,
            "duration": 0,
            "aspect_ratio": "unknown",
            "codec": None,
            "bitrate": None,
            "fps": None,
            "audio_codec": None,
            "audio_channels": None,
            "audio_sample_rate": None,
            "format_name": None,
            "file_size": None,
        }

        fmt = data.get("format", {})
        info["duration"] = float(fmt.get("duration", 0))
        info["format_name"] = fmt.get("format_name")
        info["file_size"] = int(fmt.get("size", 0)) if fmt.get("size") else None
        if fmt.get("bit_rate"):
            info["bitrate"] = int(fmt["bit_rate"])

        for stream in data.get("streams", []):
            if stream.get("codec_type") == "video" and info["width"] == 0:
                info["width"] = stream.get("width", 0)
                info["height"] = stream.get("height", 0)
                info["codec"] = stream.get("codec_name")
                r_frame_rate = stream.get("r_frame_rate", "0/1")
                if "/" in r_frame_rate:
                    num, den = r_frame_rate.split("/")
                    if int(den) > 0:
                        info["fps"] = round(int(num) / int(den), 2)
                dar = stream.get("display_aspect_ratio")
                if dar:
                    info["aspect_ratio"] = dar
                elif info["height"] > 0:
                    info["aspect_ratio"] = f"{info['width']}:{info['height']}"
            elif stream.get("codec_type") == "audio" and info["audio_codec"] is None:
                info["audio_codec"] = stream.get("codec_name")
                info["audio_channels"] = stream.get("channels")
                if stream.get("sample_rate"):
                    info["audio_sample_rate"] = int(stream["sample_rate"])

        return info

    def get_video_encoder(self, preset: str = "fast", crf: int = 18) -> List[str]:
        """Get video encoder args, preferring GPU if available."""
        if self.gpu_available:
            return ["-c:v", "h264_nvenc", "-preset", "p4", "-cq", str(crf)]
        return ["-c:v", "libx264", "-preset", preset, "-crf", str(crf)]

    def extract_audio(self, input_path: Path, output_path: Path) -> bool:
        """Extract audio from video as WAV."""
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-vn", "-acodec", "pcm_s16le", "-ar", "44100", "-ac", "2",
            str(output_path), "-y",
        ]
        return self.run_check(cmd)

    def convert_to_mp3(self, input_path: Path, output_path: Path) -> bool:
        """Convert audio to MP3."""
        cmd = [
            "ffmpeg", "-i", str(input_path),
            "-codec:a", "libmp3lame", "-qscale:a", "2",
            str(output_path), "-y",
        ]
        return self.run_check(cmd)

    def apply_video_filter(
        self, input_path: Path, output_path: Path, vf: str,
        copy_audio: bool = True, preset: str = "fast", crf: int = 18,
    ) -> bool:
        """Apply a video filter."""
        cmd = ["ffmpeg", "-i", str(input_path), "-vf", vf]
        cmd.extend(self.get_video_encoder(preset, crf))
        if copy_audio:
            cmd.extend(["-c:a", "copy"])
        cmd.extend([str(output_path), "-y"])
        return self.run_check(cmd)

    def trim(self, input_path: Path, output_path: Path, start: str, duration: float) -> bool:
        """Trim media file (stream copy for lossless)."""
        cmd = [
            "ffmpeg", "-ss", start, "-i", str(input_path),
            "-t", str(duration), "-c", "copy",
            "-avoid_negative_ts", "make_zero",
            str(output_path), "-y",
        ]
        return self.run_check(cmd)

    def concat(self, input_paths: List[Path], output_path: Path) -> bool:
        """Concatenate media files using concat demuxer."""
        list_file = output_path.parent / "concat_list.txt"
        with open(list_file, "w") as f:
            for p in input_paths:
                f.write(f"file '{p}'\n")
        cmd = [
            "ffmpeg", "-f", "concat", "-safe", "0",
            "-i", str(list_file), "-c", "copy",
            str(output_path), "-y",
        ]
        result = self.run_check(cmd)
        list_file.unlink(missing_ok=True)
        return result

    def extract_frames(
        self, video_path: Path, output_dir: Path,
        max_duration: float = 60, interval_ms: int = 500,
    ) -> List[str]:
        """Extract frames at specified interval."""
        duration = self.get_duration(video_path)
        if duration <= 0 or duration > max_duration:
            return []

        frames_dir = output_dir / "frames"
        frames_dir.mkdir(exist_ok=True)

        fps = 1000 / interval_ms
        cmd = [
            "ffmpeg", "-i", str(video_path),
            "-vf", f"fps={fps}:round=up",
            "-vsync", "vfr", "-q:v", "2",
            str(frames_dir / "frame_%04d.jpg"), "-y",
        ]
        self.run(cmd)

        # Extract last frame
        last_frame_path = frames_dir / "frame_last.jpg"
        cmd_last = [
            "ffmpeg", "-sseof", "-0.1", "-i", str(video_path),
            "-vframes", "1", "-q:v", "2",
            str(last_frame_path), "-y",
        ]
        self.run(cmd_last)

        frames = sorted([str(f) for f in frames_dir.glob("frame_*.jpg")])

        if last_frame_path.exists() and frames:
            last_num = len(frames)
            new_last_path = frames_dir / f"frame_{last_num + 1:04d}.jpg"
            if not new_last_path.exists():
                last_frame_path.rename(new_last_path)
                frames.append(str(new_last_path))

        return sorted(frames)


# Singleton
_ffmpeg_service: Optional[FFmpegService] = None


def get_ffmpeg() -> FFmpegService:
    global _ffmpeg_service
    if _ffmpeg_service is None:
        _ffmpeg_service = FFmpegService()
    return _ffmpeg_service
