import re
import unicodedata
from pathlib import Path


def sanitize_filename(filename: str, max_length: int = 200) -> str:
    """Sanitize filename to prevent path traversal and other attacks."""
    if not filename:
        return "unnamed"

    # Normalize unicode
    filename = unicodedata.normalize("NFKD", filename)

    # Get just the basename (strip directory components)
    filename = Path(filename).name

    # Remove null bytes
    filename = filename.replace("\x00", "")

    # Remove path separators
    filename = filename.replace("/", "_").replace("\\", "_")

    # Remove leading dots (hidden files)
    filename = filename.lstrip(".")

    # Replace problematic characters
    filename = re.sub(r'[<>:"|?*]', "_", filename)

    # Collapse multiple underscores/spaces
    filename = re.sub(r"[_\s]+", "_", filename)

    # Trim to max length while preserving extension
    if len(filename) > max_length:
        stem = Path(filename).stem[:max_length - 10]
        suffix = Path(filename).suffix[:10]
        filename = stem + suffix

    # Fallback if empty
    if not filename or filename == ".":
        filename = "unnamed"

    return filename
