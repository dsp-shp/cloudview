"""Directory descriptors for Cloudview's encrypted naming scheme."""

from __future__ import annotations

import os
import shutil
from pathlib import Path

from cloudview.encryption import Key
from cloudview.files import _try_decrypt_name, process_file


# TODO: remove it as we assume dir is always encrypted in any possible way
class Directory:
    """A plaintext directory descriptor with its corresponding encrypted path.

    Creating a descriptor only calculates paths; it does not rename or create
    directories on disk.
    """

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

    def encrypt(self) -> "EncryptedDirectory":
        """Return a descriptor for the same directory under its encrypted name."""
        return EncryptedDirectory(self.encrypted_path, self.key)

    def encrypt_recursively(self) -> "EncryptedDirectory":
        """Create an encrypted sibling directory, preserving this source tree."""
        if self.encrypted:
            raise ValueError("Directory is already encrypted")
        if not self.path.is_dir():
            raise NotADirectoryError(self.path)

        target_root = self.encrypted_path
        target_root.mkdir()
        try:
            _encrypt_tree(self.path, target_root, self.key)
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
            _decrypt_tree(self.path, target_root, self.key)
        except Exception:
            shutil.rmtree(target_root, ignore_errors=True)
            raise
        return Directory(target_root, self.key)


def _encrypt_tree(source: Path, target: Path, key: Key) -> None:
    for child in source.iterdir():
        if child.is_symlink():
            raise ValueError(f"Symbolic links are not supported: {child}")
        if child.name.startswith('.'): 
            # Ignore all hidden objects and also thumbnails as
            # OtherFile.encrypt_content generates encrypted thumbnails itself
            continue
        if child.is_dir():
            directory = process_directory(child, key)
            if directory.encrypted:
                raise ValueError(f"Directory is already encrypted: {child}")
            target_child = target / directory.encrypted_path.name
            target_child.mkdir()
            _encrypt_tree(child, target_child, key)
            continue

        file = process_file(child, key)
        if file.encrypted:
            raise ValueError(f"File is already encrypted: {child}")
        file.decrypted_path = child
        file.encrypted_path = target / key.encrypt_text(child.name)
        file.encrypt_content()


def _decrypt_tree(source: Path, target: Path, key: Key) -> None:
    for child in source.iterdir():
        if child.is_symlink():
            raise ValueError(f"Symbolic links are not supported: {child}")
        if child.is_dir():
            directory = process_directory(child, key)
            target_child = target / directory.decrypted_path.name
            target_child.mkdir()
            _decrypt_tree(child, target_child, key)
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
