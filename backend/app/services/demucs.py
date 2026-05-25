"""Demucs AI stem separation service."""

import logging
import os
import subprocess
from pathlib import Path
from typing import Dict

from app.services.ffmpeg import get_ffmpeg
from app.services.task_manager import get_task_manager

logger = logging.getLogger(__name__)


def process_stem_separation(task_id: str, audio_path: Path, stems: int):
    """Process audio file for stem separation (runs in background thread)."""
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()

    try:
        output_dir = Path("outputs") / task_id
        output_dir.mkdir(exist_ok=True)

        tm.set(task_id, {
            "task_type": "stem",
            "status": "processing",
            "progress": 10,
        })

        # Choose demucs model based on stem count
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
        except Exception:
            device_flag = []

        cmd = [
            "python", "-m", "demucs",
            "--name", model,
            *device_flag,
            "-o", str(demucs_output),
            str(audio_path),
        ]

        tm.update(task_id, progress=20)

        result = subprocess.run(cmd, capture_output=True, text=True, env=env)
        if result.returncode != 0:
            raise Exception(f"Demucs separation failed: {result.stderr}")

        tm.update(task_id, progress=70)

        # Get the stem name from input file
        stem_name = audio_path.stem
        separated_dir = demucs_output / model / stem_name

        files: Dict[str, str] = {}

        vocals_file = separated_dir / "vocals.wav"
        if vocals_file.exists():
            vocals_mp3 = output_dir / "vocals.mp3"
            ffmpeg.convert_to_mp3(vocals_file, vocals_mp3)
            files["vocals"] = str(vocals_mp3)

        if stems == 2:
            bass_file = separated_dir / "bass.wav"
            drums_file = separated_dir / "drums.wav"
            other_file = separated_dir / "other.wav"
            instrumental_wav = output_dir / "instrumental.wav"

            if bass_file.exists() and drums_file.exists() and other_file.exists():
                # Mix non-vocal stems
                mix_cmd = ["ffmpeg"]
                for f in [bass_file, drums_file, other_file]:
                    mix_cmd.extend(["-i", str(f)])
                mix_cmd.extend([
                    "-filter_complex",
                    f"[0:a][1:a][2:a]amix=inputs=3:duration=longest",
                    str(instrumental_wav), "-y",
                ])
                ffmpeg.run(mix_cmd)
                instrumental_mp3 = output_dir / "instrumental.mp3"
                ffmpeg.convert_to_mp3(instrumental_wav, instrumental_mp3)
                files["instrumental"] = str(instrumental_mp3)
        else:
            for stem in ["drums", "bass", "other"]:
                stem_file = separated_dir / f"{stem}.wav"
                if stem_file.exists():
                    stem_mp3 = output_dir / f"{stem}.mp3"
                    ffmpeg.convert_to_mp3(stem_file, stem_mp3)
                    files[stem] = str(stem_mp3)

            if stems == 5:
                piano_file = separated_dir / "piano.wav"
                if piano_file.exists():
                    piano_mp3 = output_dir / "piano.mp3"
                    ffmpeg.convert_to_mp3(piano_file, piano_mp3)
                    files["piano"] = str(piano_mp3)

        tm.set(task_id, {
            "task_type": "stem",
            "status": "completed",
            "progress": 100,
            "files": files,
        })

    except Exception as e:
        logger.error("Stem separation failed for %s: %s", task_id, e)
        tm.set(task_id, {
            "task_type": "stem",
            "status": "failed",
            "progress": 0,
            "error": str(e),
        })
