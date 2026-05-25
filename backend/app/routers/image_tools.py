"""Image tool endpoints: compress, resize, crop, convert format."""

import shutil
from pathlib import Path
from typing import List

from fastapi import APIRouter, BackgroundTasks, File, HTTPException, UploadFile

from app.services.task_manager import get_task_manager
from app.services.file_manager import get_file_manager
from app.services.ffmpeg import get_ffmpeg

router = APIRouter(prefix="/api/tools")


def _init_image_task(image: UploadFile, tool_type: str, output_name: str, params: dict):
    """Common init for image tool endpoints."""
    content_type = image.content_type or ""
    if not content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    image_path = fm.save_upload(task_id, image)
    output_dir = fm.create_output_dir(task_id)
    output_path = output_dir / output_name
    original_size = image_path.stat().st_size
    tm.init_tool_task(task_id, tool_type, image.filename or "image", "image", original_size, params)
    return task_id, image_path, output_path


# ---- Processing functions ----

def _process_compress_image(task_id: str, input_path: Path, output_path: Path, ext: str, quality: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        original_size = input_path.stat().st_size
        tm.update_progress(task_id, 20, "processing", original_size=original_size)

        if ext in [".png"]:
            output_path = output_path.with_suffix(".jpg")
            q_value = max(2, min(31, int(31 - (quality / 100) * 29)))
            cmd = ["ffmpeg", "-i", str(input_path), "-q:v", str(q_value), str(output_path), "-y"]
        elif ext in [".jpg", ".jpeg"]:
            q_value = max(2, min(31, int(31 - (quality / 100) * 29)))
            cmd = ["ffmpeg", "-i", str(input_path), "-q:v", str(q_value), str(output_path), "-y"]
        elif ext in [".webp"]:
            cmd = ["ffmpeg", "-i", str(input_path), "-quality", str(quality), "-compression_level", "6", str(output_path), "-y"]
        else:
            output_path = output_path.with_suffix(".jpg")
            q_value = max(2, min(31, int(31 - (quality / 100) * 29)))
            cmd = ["ffmpeg", "-i", str(input_path), "-q:v", str(q_value), str(output_path), "-y"]

        result = ffmpeg.run(cmd)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")
        output_size = output_path.stat().st_size
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_type="image", original_size=original_size, output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


def _process_resize_image(task_id: str, image_path: Path, output_path: Path, width: int, height: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        if width == -1:
            scale = f"scale=-1:{height}"
        elif height == -1:
            scale = f"scale={width}:-1"
        else:
            scale = f"scale={width}:{height}"
        cmd = ["ffmpeg", "-i", str(image_path), "-vf", scale, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg resize image failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        image_path.unlink(missing_ok=True)


def _process_crop_image(task_id: str, image_path: Path, output_path: Path, x: int, y: int, width: int, height: int):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        vf = f"crop={width}:{height}:{x}:{y}"
        cmd = ["ffmpeg", "-i", str(image_path), "-vf", vf, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg crop image failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        image_path.unlink(missing_ok=True)


def _process_convert_image(task_id: str, image_path: Path, output_path: Path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(image_path), str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg image conversion failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        original_size = image_path.stat().st_size
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), original_size=original_size, output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        image_path.unlink(missing_ok=True)


# ---- API Endpoints ----

@router.post("/compress-image")
async def compress_image_endpoint(background_tasks: BackgroundTasks, image: UploadFile = File(...), quality: int = 80):
    content_type = image.content_type or ""
    if not content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    quality = max(1, min(100, quality))
    ext = Path(image.filename).suffix.lower() if image.filename else ".jpg"

    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    input_path = fm.save_upload(task_id, image)
    output_dir = fm.create_output_dir(task_id)

    ext_map = {".png": "compressed.png", ".jpg": "compressed.jpg", ".jpeg": "compressed.jpg", ".webp": "compressed.webp"}
    output_name = ext_map.get(ext, "compressed.jpg")
    output_path = output_dir / output_name

    tm.init_tool_task(task_id, "compress-image", image.filename or "image", "image", params={"quality": quality})
    background_tasks.add_task(_process_compress_image, task_id, input_path, output_path, ext, quality)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/resize-image")
async def resize_image_endpoint(background_tasks: BackgroundTasks, image: UploadFile = File(...), width: int = 800, height: int = 600):
    ext = Path(image.filename).suffix if image.filename else ".jpg"
    task_id, image_path, output_path = _init_image_task(image, "resize-image", f"resized_{width}x{height}{ext}", {"width": width, "height": height})
    background_tasks.add_task(_process_resize_image, task_id, image_path, output_path, width, height)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/crop-image")
async def crop_image_endpoint(background_tasks: BackgroundTasks, image: UploadFile = File(...), x: int = 0, y: int = 0, width: int = 100, height: int = 100):
    ext = Path(image.filename).suffix if image.filename else ".jpg"
    task_id, image_path, output_path = _init_image_task(image, "crop-image", f"cropped{ext}", {"x": x, "y": y, "width": width, "height": height})
    background_tasks.add_task(_process_crop_image, task_id, image_path, output_path, x, y, width, height)
    return {"task_id": task_id, "message": "Processing started"}


@router.post("/convert-image")
async def convert_image_endpoint(background_tasks: BackgroundTasks, image: UploadFile = File(...), format: str = "png"):
    valid_formats = ["png", "jpg", "webp", "bmp", "gif"]
    if format not in valid_formats:
        format = "png"
    task_id, image_path, output_path = _init_image_task(image, "convert-image", f"converted.{format}", {"format": format})
    background_tasks.add_task(_process_convert_image, task_id, image_path, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Image Watermark ----

def _process_image_watermark(task_id, image_path, output_path, text, position, opacity, fontsize):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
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
        cmd = ["ffmpeg", "-i", str(image_path), "-vf", f"drawtext=text='{safe_text}':fontsize={fontsize}:fontcolor=white@{alpha_val}:x={x}:y={y}", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg image-watermark failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/image-watermark")
async def image_watermark_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...), text: str = "Sample", position: str = "center", opacity: float = 0.5, fontsize: int = 36):
    task_id, image_path, output_path = _init_image_task(file, "image-watermark", "watermarked.png", {"text": text, "position": position, "opacity": opacity, "fontsize": fontsize})
    background_tasks.add_task(_process_image_watermark, task_id, image_path, output_path, text, position, opacity, fontsize)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Image Rotate ----

def _process_image_rotate(task_id, image_path, output_path, angle):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        if angle == 90:
            vf = "transpose=1"
        elif angle == 180:
            vf = "transpose=1,transpose=1"
        elif angle == 270:
            vf = "transpose=2"
        else:
            vf = f"rotate={angle}*PI/180:fillcolor=none"
        cmd = ["ffmpeg", "-i", str(image_path), "-vf", vf, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg image-rotate failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/image-rotate")
async def image_rotate_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...), angle: int = 90):
    task_id, image_path, output_path = _init_image_task(file, "image-rotate", "rotated.png", {"angle": angle})
    background_tasks.add_task(_process_image_rotate, task_id, image_path, output_path, angle)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Image Filter ----

IMAGE_FILTER_MAP = {
    "grayscale": "hue=s=0",
    "sepia": "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131",
    "invert": "negate",
    "blur": "boxblur=5",
    "sharpen": "unsharp=5:5:1.0:5:5:0.0",
    "emboss": "convolution=-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2:-2 -1 0 -1 1 1 0 1 2",
    "edge": "edgedetect=low=0.1:high=0.4",
}


def _process_image_filter(task_id, image_path, output_path, filter_type):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        vf = IMAGE_FILTER_MAP.get(filter_type, IMAGE_FILTER_MAP["grayscale"])
        cmd = ["ffmpeg", "-i", str(image_path), "-vf", vf, str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg image-filter failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/image-filter")
async def image_filter_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...), filter_type: str = "grayscale"):
    task_id, image_path, output_path = _init_image_task(file, "image-filter", "filtered.png", {"filter_type": filter_type})
    background_tasks.add_task(_process_image_filter, task_id, image_path, output_path, filter_type)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Image to PDF ----

def _process_image_to_pdf(task_id, input_paths, output_path):
    tm = get_task_manager()
    try:
        from PIL import Image as PILImage
        tm.update_progress(task_id, 20, "processing")
        images = []
        for p in input_paths:
            img = PILImage.open(p)
            if img.mode == "RGBA":
                img = img.convert("RGB")
            images.append(img)
        tm.update_progress(task_id, 60, "processing")
        if len(images) == 1:
            images[0].save(str(output_path), "PDF")
        else:
            images[0].save(str(output_path), "PDF", save_all=True, append_images=images[1:])
        for img in images:
            img.close()
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_type="document", output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        for p in input_paths:
            p.unlink(missing_ok=True)


@router.post("/image-to-pdf")
async def image_to_pdf_endpoint(background_tasks: BackgroundTasks, files: List[UploadFile] = File(...)):
    for f in files:
        if not f.content_type or not f.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail=f"File {f.filename} must be an image")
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
    output_path = output_dir / "output.pdf"
    tm.init_tool_task(task_id, "image-to-pdf", files[0].filename or "image", "document", total_size, {"file_count": len(files)})
    background_tasks.add_task(_process_image_to_pdf, task_id, input_paths, output_path)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Blur Image ----

def _process_blur_image(task_id, image_path, output_path, radius):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        cmd = ["ffmpeg", "-i", str(image_path), "-vf", f"boxblur={radius}", str(output_path), "-y"]
        if not ffmpeg.run_check(cmd):
            raise Exception("FFmpeg blur-image failed")
        output_size = output_path.stat().st_size if output_path.exists() else 0
        tm.update_progress(task_id, 100, "completed", output_file=str(output_path), output_size=output_size)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))


@router.post("/blur-image")
async def blur_image_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...), radius: int = 10):
    radius = max(1, min(30, radius))
    task_id, image_path, output_path = _init_image_task(file, "blur-image", "blurred.png", {"radius": radius})
    background_tasks.add_task(_process_blur_image, task_id, image_path, output_path, radius)
    return {"task_id": task_id, "message": "Processing started"}


# ---- Image Metadata ----

def _process_image_metadata(task_id, input_path):
    tm = get_task_manager()
    ffmpeg = get_ffmpeg()
    try:
        tm.update_progress(task_id, 20, "processing")
        metadata = ffmpeg.probe(input_path)
        if not metadata:
            metadata = {"error": "Could not extract metadata"}
        task = tm.get(task_id)
        params = task.get("params", {}) if task else {}
        params["metadata"] = metadata
        tm.update_progress(task_id, 100, "completed")
        # Update params separately
        if task:
            task["params"] = params
            from app.services.task_manager import get_task_manager as _gtm
            _gtm().set(task_id, task)
    except Exception as e:
        tm.update_progress(task_id, 0, "failed", error=str(e))
    finally:
        input_path.unlink(missing_ok=True)


@router.post("/image-metadata")
async def image_metadata_endpoint(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    content_type = file.content_type or ""
    if not content_type.startswith("image/") and not content_type.startswith("video/") and not content_type.startswith("audio/"):
        raise HTTPException(status_code=400, detail="File must be an image, video, or audio")
    fm = get_file_manager()
    tm = get_task_manager()
    task_id = fm.generate_task_id()
    input_path = fm.save_upload(task_id, file)
    fm.create_output_dir(task_id)
    original_size = input_path.stat().st_size
    tm.init_tool_task(task_id, "image-metadata", file.filename or "file", "metadata", original_size, {})
    background_tasks.add_task(_process_image_metadata, task_id, input_path)
    return {"task_id": task_id, "message": "Processing started"}
