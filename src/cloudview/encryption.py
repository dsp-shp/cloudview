"""Deterministic, authenticated filename service encryption."""

from __future__ import annotations

import base64
import hashlib
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM, AESSIV
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

_ENCRYPTION_SECRET = os.getenv('CLOUDVIEW_SECRET', 'cloudview')
_KDF_SALT = f"{_ENCRYPTION_SECRET}/name-key/v1".encode()
_AAD = [f"{_ENCRYPTION_SECRET}/filename/v1".encode()]
_SCRYPT_N = 1 << 15
_SCRYPT_R = 8
_SCRYPT_P = 1
_SCRYPT_MAXMEM = 64 * 1024 * 1024
_CONTENT_MAGIC = b"CVF1"
_CONTENT_SALT_BYTES = 16
_CONTENT_NONCE_BYTES = 12
_CONTENT_HEADER_BYTES = (
    len(_CONTENT_MAGIC) + _CONTENT_SALT_BYTES + _CONTENT_NONCE_BYTES
)
_CONTENT_INFO = f"{_ENCRYPTION_SECRET}/file-content/v1".encode()


class Key:
    """Password-derived session key for filename and content encryption.

    Derive one ``Key`` per unlocked session and reuse it for all filenames.
    """

    __slots__ = ("_cipher", "_master_key")

    def __init__(self, password: str) -> None:
        if not isinstance(password, str):
            raise TypeError("password must be str")
        password_bytes = password.encode("utf-8")
        key_bytes = hashlib.scrypt(
            password_bytes,
            salt=_KDF_SALT,
            n=_SCRYPT_N,
            r=_SCRYPT_R,
            p=_SCRYPT_P,
            dklen=64,
            maxmem=_SCRYPT_MAXMEM,
        )
        self._master_key = key_bytes
        self._cipher = AESSIV(self._master_key)

    def encrypt_text(self, name: str) -> str:
        """Return a stable, URL-safe encrypted token for a Unicode filename."""
        if not isinstance(name, str):
            raise TypeError("name must be str")
        ciphertext = self._cipher.encrypt(name.encode("utf-8"), _AAD)
        token = base64.urlsafe_b64encode(ciphertext).rstrip(b"=").decode("ascii")
        return token

    def decrypt_text(self, token: str) -> str:
        """Authenticate and decrypt a service filename token."""
        if not isinstance(token, str):
            raise TypeError("encrypted name must be str")
        try:
            raw = token.encode("ascii")
            ciphertext = base64.b64decode(
                raw + b"=" * (-len(raw) % 4), altchars=b"-_", validate=True
            )
            if base64.urlsafe_b64encode(ciphertext).rstrip(b"=") != raw:
                raise ValueError("non-canonical Base64")
        except (UnicodeEncodeError, ValueError) as exc:
            raise ValueError("invalid encrypted name encoding") from exc
        if len(ciphertext) < 16:
            raise ValueError("invalid encrypted name length")

        try:
            plaintext = self._cipher.decrypt(ciphertext, _AAD)
        except InvalidTag as exc:
            raise ValueError("wrong password or corrupted encrypted name") from exc
        try:
            return plaintext.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise ValueError("decrypted name is not valid UTF-8") from exc

    def encrypt_bytes(self, data: bytes) -> bytes:
        """Encrypt a complete in-memory payload and return a versioned envelope.

        The input can be bytes produced by Pillow's ``BytesIO.getvalue()``.
        This one-shot operation is intended for images, not very large videos.
        """
        if not isinstance(data, bytes):
            raise TypeError("data must be bytes")

        salt = os.urandom(_CONTENT_SALT_BYTES)
        nonce = os.urandom(_CONTENT_NONCE_BYTES)
        header = _CONTENT_MAGIC + salt + nonce
        content_key = HKDF(
            algorithm=hashes.SHA256(),
            length=32,
            salt=salt,
            info=_CONTENT_INFO,
        ).derive(self._master_key)
        ciphertext = AESGCM(content_key).encrypt(nonce, data, header)
        return header + ciphertext

    def decrypt_bytes(self, envelope: bytes) -> bytes:
        """Authenticate and decrypt an in-memory content envelope."""
        if not isinstance(envelope, bytes):
            raise TypeError("envelope must be bytes")
        if len(envelope) < _CONTENT_HEADER_BYTES + 16:
            raise ValueError("encrypted content is too short")
        if envelope[: len(_CONTENT_MAGIC)] != _CONTENT_MAGIC:
            raise ValueError("unsupported encrypted content format")

        salt_start = len(_CONTENT_MAGIC)
        salt_end = salt_start + _CONTENT_SALT_BYTES
        nonce_end = salt_end + _CONTENT_NONCE_BYTES
        header = envelope[:nonce_end]
        salt = envelope[salt_start:salt_end]
        nonce = envelope[salt_end:nonce_end]
        content_key = HKDF(
            algorithm=hashes.SHA256(),
            length=32,
            salt=salt,
            info=_CONTENT_INFO,
        ).derive(self._master_key)
        try:
            return AESGCM(content_key).decrypt(nonce, envelope[nonce_end:], header)
        except InvalidTag as exc:
            raise ValueError("wrong password or corrupted encrypted content") from exc

    @property
    def archive_password(self) -> str:
        """Return a stable high-entropy password for encrypted 7z containers."""
        return self._master_key.hex()
