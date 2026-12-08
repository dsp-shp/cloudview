"""Directory descriptors for encrypted naming scheme."""

from __future__ import annotations

import logging
import os
import re
import shutil
from pathlib import Path

from tqdm import tqdm

from cloudview.server.encryption import Key
from cloudview.server.files import _try_decrypt_name, process_file

logger = logging.getLogger(__name__)


class Directory:
    """A plaintext directory descriptor with its corresponding encrypted path.

    Creating a descriptor only calculates paths; it does not rename or create
    directories on disk.
    """

    # TODO: add metadata

    def __init__(self, path: str | os.PathLike[str], key: Key) -> None:
        self.path = Path(path)
        self.key = key
        self._encrypted = False
        self.decrypted_path = self.path
        self.encrypted_path = self.path.with_name(key.encrypt_text(self.path.name))

    @property
    def encrypted(self) -> bool:
        """Whether this descriptor refers to a directory with an encrypted name."""
        return self._encrypted

    def encrypt(self) -> EncryptedDirectory:
        """Return a descriptor for the same directory under its encrypted name."""
        return EncryptedDirectory(self.encrypted_path, self.key)

    def encrypt_recursively(self, ignore_patterns: set[str] | None = None) -> EncryptedDirectory:
        """Create an encrypted sibling directory, preserving this source tree."""
        if self.encrypted:
            raise ValueError("Directory is already encrypted")
        if not self.path.is_dir():
            raise NotADirectoryError(self.path)

        target_root = self.encrypted_path
        target_root.mkdir()
        try:
            total = sum(1 for _ in self.path.rglob("*"))
            with tqdm(total=total, desc="Encrypting", unit="item") as progress:
                _encrypt_tree(self.path, target_root, self.key, progress, ignore_patterns=ignore_patterns)
        except Exception:
            shutil.rmtree(target_root, ignore_errors=True)
            raise
        return EncryptedDirectory(target_root, self.key)


class EncryptedDirectory(Directory):
    """An encrypted directory descriptor with its corresponding plaintext path."""

    def __init__(self, path: str | os.PathLike[str], key: Key) -> None:
        self.path = Path(path)
        self.key = key
        self._encrypted = True
        self.encrypted_path = self.path
        self.decrypted_path = self.path.with_name(key.decrypt_text(self.path.name))

    def decrypt(self) -> Directory:
        """Return a descriptor for the same directory under its plaintext name."""
        return Directory(self.decrypted_path, self.key)

    def decrypt_recursively(self) -> Directory:
        """Create a decrypted sibling directory, preserving this source tree."""
        if not self.path.is_dir():
            raise NotADirectoryError(self.path)

        target_root = self.decrypted_path
        target_root.mkdir()
        try:
            total = sum(1 for _ in self.path.rglob("*"))
            with tqdm(total=total, desc="Decrypting", unit="item") as progress:
                _decrypt_tree(self.path, target_root, self.key, progress)
        except Exception:
            shutil.rmtree(target_root, ignore_errors=True)
            raise
        return Directory(target_root, self.key)


def _encrypt_tree(source: Path, target: Path, key: Key, progress: tqdm, ignore_patterns: set[str] | None = None) -> None:
    for child in source.iterdir():
        progress.update(1)
        if child.is_symlink():
            raise ValueError(f"Symbolic links are not supported: {child}")
        if child.name.startswith('.'): 
            # Ignore all hidden objects and also thumbnails as
            # OtherFile.encrypt_content generates encrypted thumbnails itself
            if child.is_dir():
                progress.update(sum(1 for _ in child.rglob("*")))
            continue
        if child.is_dir():
            directory = process_directory(child, key)
            if directory.encrypted:
                raise ValueError(f"Directory is already encrypted: {child}")
            target_child = target / directory.encrypted_path.name
            target_child.mkdir()
            _encrypt_tree(child, target_child, key, progress, ignore_patterns)
            continue

        if ignore_patterns and re.match("|".join(ignore_patterns), child.name):
            logger.debug(f"Ignoring file {child} due to ignore patterns")
            continue
        file = process_file(child, key)
        if file.encrypted:
            raise ValueError(f"File is already encrypted: {child}")
        file.decrypted_path = child
        file.encrypted_path = target / key.encrypt_text(child.name)
        file.encrypt_content()


def _decrypt_tree(source: Path, target: Path, key: Key, progress: tqdm) -> None:
    for child in source.iterdir():
        progress.update(1)
        if child.is_symlink():
            raise ValueError(f"Symbolic links are not supported: {child}")
        if child.is_dir():
            directory = process_directory(child, key)
            target_child = target / directory.decrypted_path.name
            target_child.mkdir()
            _decrypt_tree(child, target_child, key, progress)
            continue

        file = process_file(child, key)
        if not file.encrypted:
            shutil.copy2(child, target / child.name)
            continue
        file.decrypted_path = target / file.decrypted_path.name
        file.decrypt_content()


def process_directory(path: str | os.PathLike[str], key: Key) -> Directory:
    """Inspect a directory path and return the matching descriptor, without I/O."""
    source = Path(path)
    if not source.is_dir():
        raise NotADirectoryError(source)

    if _try_decrypt_name(key, source.name) is not None:
        return EncryptedDirectory(source, key)
    return Directory(source, key)
