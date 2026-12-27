import base64
import hashlib
import hmac
import io
import os
import uuid
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.config.settings import get_settings


def encode_image_for_db(pil_image: Image.Image, max_dim: int = 1024, quality: int = 82) -> str:
    """Encode an RGB Pillow image as a compact base64 JPEG for MongoDB persistence."""
    img = pil_image.convert("RGB")
    img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality, optimize=True)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def decode_image_from_db(encoded: str) -> bytes:
    """Decode a base64-encoded image stored in MongoDB."""
    return base64.b64decode(encoded.encode("ascii"))


ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/jpg"}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG"}


def validate_and_save_image(upload: UploadFile) -> Tuple[Path, str, Image.Image]:
    """
    Validate an uploaded plant image (extension, MIME type, size <= 10 MB, and
    actual image bytes via Pillow) and save it safely under `uploads/`.

    Returns: (saved_absolute_path, relative_url_path, pil_rgb_image)
    """
    settings = get_settings()
    settings.ensure_directories()

    original_name = upload.filename or ""
    ext = Path(original_name).suffix.lower()
    content_type = (upload.content_type or "").lower()

    if ext not in ALLOWED_EXTENSIONS and content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "invalid_image_format",
                "message": "Invalid file format. Only JPG/JPEG and PNG images are allowed.",
            },
        )

    raw_bytes = upload.file.read(settings.max_upload_size_bytes + 1)
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "empty_file",
                "message": "The uploaded image file is empty.",
            },
        )

    if len(raw_bytes) > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail={
                "error": "file_too_large",
                "message": f"Image exceeds the maximum allowed size of {settings.max_upload_size_mb} MB.",
            },
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            detected_format = (img.format or "").upper()
            if detected_format not in ALLOWED_PIL_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "error": "invalid_image_format",
                        "message": "Uploaded file content is not a valid JPEG or PNG image.",
                    },
                )
            oriented = ImageOps.exif_transpose(img)
            rgb_image = oriented.convert("RGB")
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "invalid_image_content",
                "message": "Could not decode the uploaded file as a valid image.",
            },
        )

    safe_ext = ".png" if detected_format == "PNG" else ".jpg"
    filename = f"{uuid.uuid4().hex}{safe_ext}"
    destination = (settings.upload_path / filename).resolve()

    # Path traversal guard
    if settings.upload_path.resolve() not in destination.parents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "invalid_file_path",
                "message": "Unsafe file path rejected.",
            },
        )

    destination.write_bytes(raw_bytes)
    public_url = f"/uploads/{filename}"
    return destination, public_url, rgb_image


def safe_file_in_dir(base_dir: Path, filename: str) -> Path:
    """Resolve a filename safely inside base_dir preventing directory traversal."""
    candidate = (base_dir / Path(filename).name).resolve()
    if base_dir.resolve() not in candidate.parents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "invalid_file_path", "message": "Invalid file path."},
        )
    return candidate


def hash_password(plain_password: str) -> str:
    """Hash a password using standard-library scrypt with a random salt."""
    salt = os.urandom(16)
    digest = hashlib.scrypt(
        plain_password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1
    )
    return f"{salt.hex()}:{digest.hex()}"


def verify_password(plain_password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored scrypt salt:digest hash."""
    try:
        salt_hex, digest_hex = stored_hash.split(":", 1)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
        actual = hashlib.scrypt(
            plain_password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1
        )
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False
