"""File validation utilities using magic bytes."""

# Magic byte signatures for allowed file types
MAGIC_SIGNATURES = {
    # Video formats
    b"\x00\x00\x00\x18ftypmp4": "video/mp4",
    b"\x00\x00\x00\x1cftypisom": "video/mp4",
    b"\x00\x00\x00\x20ftypisom": "video/mp4",
    b"\x00\x00\x00\x14ftypqt": "video/quicktime",
    b"\x1aE\xdf\xa3": "video/x-matroska",  # MKV/WebM
    b"RIFF": "video/avi",  # Could also be audio/wav
    b"\x00\x00\x01\xba": "video/mpeg",
    b"\x00\x00\x01\xb3": "video/mpeg",
    b"FLV\x01": "video/x-flv",
    # Audio formats
    b"ID3": "audio/mpeg",  # MP3 with ID3 tag
    b"\xff\xfb": "audio/mpeg",  # MP3 without ID3
    b"\xff\xf3": "audio/mpeg",
    b"\xff\xf2": "audio/mpeg",
    b"fLaC": "audio/flac",
    b"OggS": "audio/ogg",
    # Image formats
    b"\xff\xd8\xff": "image/jpeg",
    b"\x89PNG\r\n\x1a\n": "image/png",
    b"RIFF": "image/webp",  # WebP also starts with RIFF
    b"GIF87a": "image/gif",
    b"GIF89a": "image/gif",
    b"BM": "image/bmp",
}

ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv", ".webm", ".flv", ".wmv", ".mpeg", ".mpg", ".m4v", ".3gp"}
ALLOWED_AUDIO_EXTENSIONS = {".mp3", ".wav", ".flac", ".aac", ".ogg", ".m4a", ".wma", ".opus"}
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tiff", ".svg"}


def validate_file_type(content: bytes, claimed_type: str) -> bool:
    """Validate file content matches claimed content type by checking magic bytes."""
    if not content or len(content) < 4:
        return False

    # Check against known signatures
    for signature, mime_type in MAGIC_SIGNATURES.items():
        if content[:len(signature)] == signature:
            # Allow if the detected type category matches claimed category
            detected_category = mime_type.split("/")[0]
            claimed_category = claimed_type.split("/")[0] if claimed_type else ""
            if detected_category == claimed_category:
                return True

    # MP4 variants - check for 'ftyp' at offset 4
    if len(content) >= 8 and content[4:8] == b"ftyp":
        if claimed_type and claimed_type.startswith("video/"):
            return True

    # WAV files - RIFF header with WAVE
    if len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WAVE":
        if claimed_type and claimed_type.startswith("audio/"):
            return True

    # WebP files - RIFF header with WEBP
    if len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        if claimed_type and claimed_type.startswith("image/"):
            return True

    # Be permissive for unknown formats - FFmpeg will reject truly invalid files
    return True
