"""File objects and content handlers for encrypted storage."""

from __future__ import annotations

import logging
import os
import tempfile
from pathlib import Path
from typing import ClassVar

import py7zr

from cloudview.server.encryption import Key

logger = logging.getLogger(__name__)

IMAGE_SUFFIXES = frozenset(
    {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".tif", ".tiff", ".heic"}
)
KNOWN_SUFFIXES = IMAGE_SUFFIXES | frozenset(
    {
        ".7z", ".zip", ".rar", ".tar", ".gz", ".bz2", ".xz",
        ".mp4", ".mov", ".mkv", ".avi", ".webm", ".mp3", ".wav",
        ".flac", ".m4a", ".pdf", ".txt", ".md", ".doc", ".docx",
        ".xls", ".xlsx", ".ppt", ".pptx", ".csv", ".json", ".xml",
        ".html", ".css", ".js", ".py", ".rtf", ".odt", ".ods",
    }
)


class File:
    """A file descriptor; constructing or detecting one never writes data."""

    image_suffixes: ClassVar[frozenset[str]] = IMAGE_SUFFIXES
    thumbnail_path: Path | None = None

    def __init__(self, path: str | os.PathLike[str], key: Key, *, encrypted: bool) -> None:
        self.path = Path(path)
        self.key = key
        self._encrypted = encrypted
        if encrypted:
            self.encrypted_path = self.path
            self.decrypted_path = self.path.with_name(key.decrypt_text(self.path.name))
        else:
            self.decrypted_path = self.path
            self.encrypted_path = self.path.with_name(key.encrypt_text(self.path.name))
            
        # Load thumbnail only for files
        if isinstance(self, (EncryptedOtherFile, OtherFile)):
            self.thumbnail_path = self.path.parent / (
                _ := (key.encrypt_text if encrypted else str)
            )('.thumbnails') / _(self.decrypted_path.name + '.jpg')
            if not self.thumbnail_path.exists():
                self.thumbnail_path = None
            else:
                self.thumbnail = process_file(self.thumbnail_path, key)
                # TODO: possibly right here make thumbnail unpacking already
        else:
            self.thumbnail_path = self.decrypted_path
            self.thumbnail = self


    @property
    def encrypted(self) -> bool:
        """Whether this object's path refers to an encrypted file."""
        return self._encrypted

    @property
    def content_size(self) -> int | None:
        """Known size of the decrypted content, when available."""
        if self.encrypted:
            return None
        try:
            return self.decrypted_path.stat().st_size
        except OSError:
            return None


class ImageEncryptMixin:
    """Encrypt plaintext image content into an authenticated byte envelope."""

    def encrypt_content(self, path: Path | None = None) -> None:
        path = path or self.encrypted_path
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(self.key.encrypt_bytes(self.decrypted_path.read_bytes()))


class ImageDecryptMixin:
    """Decrypt an image content envelope into its original bytes."""

    def decrypt_content(self) -> None:
        self.decrypted_path.write_bytes(self.key.decrypt_bytes(self.encrypted_path.read_bytes()))


class OtherEncryptMixin:
    """Archive plaintext files without compression and encrypt the 7z headers."""

    def encrypt_content(self) -> None:
        from cloudview.server.utils import create_thumbnail
        with py7zr.SevenZipFile(
            self.encrypted_path,
            mode="w",
            password=self.key.archive_password,
            filters=[{"id": py7zr.FILTER_COPY}],
            header_encryption=True,
        ) as archive:
            archive.write(self.decrypted_path, arcname=self.decrypted_path.name)
        # TODO: add except fallback here
        try:
            with create_thumbnail(self.decrypted_path) as thumbnail:
                process_file(thumbnail, self.key).encrypt_content(self.encrypted_path.parent / self.key.encrypt_text('.thumbnails') / self.key.encrypt_text(f'{self.decrypted_path.name}.jpg'))
        except Exception as e: # noqa: BLE001
            logger.error(f'Failed thumbnail generation for {self.path}: {e}')


class OtherDecryptMixin:
    """Decrypt and extract one file from an encrypted 7z archive."""

    @property
    def content_size(self) -> int | None:
        with py7zr.SevenZipFile(
            self.encrypted_path, mode="r", password=self.key.archive_password
        ) as archive:
            names = archive.getnames()
            member_name = self.decrypted_path.name
            if len(names) != 1 or Path(names[0]).name != member_name:
                raise ValueError("archive contents do not match the decrypted filename")
            for item in archive.list():
                if Path(item.filename).name == member_name:
                    size = getattr(item, "uncompressed", None)
                    return int(size) if size is not None else None
        return None

    def decrypt_content(self) -> None:
        member_name = self.decrypted_path.name
        with tempfile.TemporaryDirectory(dir=self.decrypted_path.parent) as temp_dir:
            temp_path = Path(temp_dir)
            with py7zr.SevenZipFile(
                self.encrypted_path, mode="r", password=self.key.archive_password
            ) as archive:
                names = archive.getnames()
                if len(names) != 1 or Path(names[0]).name != member_name:
                    raise ValueError("archive contents do not match the decrypted filename")
                archive.extract(path=temp_path, targets=names)
            extracted = temp_path / member_name
            if not extracted.is_file():
                raise ValueError("archive did not contain a regular file")
            os.replace(extracted, self.decrypted_path)
        # TODO: add generic image from web if thumbnail file wasn't found


class ImageFile(ImageEncryptMixin, File):
    """Unencrypted image file; exposes only the encrypt operation."""

    def __init__(self, path: str | os.PathLike[str], key: Key) -> None:
        super().__init__(path, key, encrypted=False)

    def encrypt(self) -> EncryptedImageFile:
        # self.encrypt_content()
        return EncryptedImageFile(self.encrypted_path, self.key)


class EncryptedImageFile(ImageDecryptMixin, File):
    """Encrypted image file; exposes only the decrypt operation."""

    def __init__(self, path: str | os.PathLike[str], key: Key) -> None:
        super().__init__(path, key, encrypted=True)

    def decrypt(self) -> ImageFile:
        # self.decrypt_content()
        return ImageFile(self.decrypted_path, self.key)


class OtherFile(OtherEncryptMixin, File):
    """Unencrypted non-image file; exposes only the encrypt operation."""

    def __init__(self, path: str | os.PathLike[str], key: Key) -> None:
        super().__init__(path, key, encrypted=False)

    def encrypt(self) -> EncryptedOtherFile:
        # self.encrypt_content()
        return EncryptedOtherFile(self.encrypted_path, self.key)


class EncryptedOtherFile(OtherDecryptMixin, File):
    """Encrypted non-image file; exposes only the decrypt operation."""

    def __init__(self, path: str | os.PathLike[str], key: Key) -> None:
        super().__init__(path, key, encrypted=True)

    def decrypt(self) -> OtherFile:
        # self.decrypt_content()
        return OtherFile(self.decrypted_path, self.key)


def process_file(path: str | os.PathLike[str], key: Key) -> File:
    """Inspect a file and return its typed object without writing anything.

    Encrypted names are recognized by decrypting the basename and checking its
    suffix against ``KNOWN_SUFFIXES``. Otherwise the existing filename suffix
    is used to classify the plaintext file.
    """
    source = Path(path)
    if not source.is_file():
        raise FileNotFoundError(source)

    original_name = _try_decrypt_name(key, source.name)
    suffix = Path(original_name).suffix.lower() if original_name is not None else ""
    if suffix in KNOWN_SUFFIXES:
        if suffix in IMAGE_SUFFIXES:
            return EncryptedImageFile(source, key)
        return EncryptedOtherFile(source, key)

    if source.suffix.lower() in IMAGE_SUFFIXES:
        return ImageFile(source, key)
    return OtherFile(source, key)


def _try_decrypt_name(key: Key, name: str) -> str | None:
    try:
        return key.decrypt_text(name)
    except (ValueError, TypeError):
        return None
