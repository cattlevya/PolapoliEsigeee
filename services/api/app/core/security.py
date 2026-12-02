"""Keamanan otentikasi Argon2, JWT, dan pembatas percobaan login."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import status
from jose import JWTError, jwt

from app.core.config import Settings
from app.core.errors import AppError

_PH = PasswordHasher()


def hash_password(plain: str) -> str:
    """Hash kata sandi dengan Argon2."""
    return _PH.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    """Verifikasi kata sandi terhadap hash Argon2 secara aman."""
    try:
        return _PH.verify(hashed, plain)
    except (VerifyMismatchError, InvalidHashError):
        return False


def create_access_token(
    user_id: int,
    email: str,
    peran: str,
    posko_id: int | None,
    settings: Settings,
) -> str:
    """Buat token JWT berumur pendek untuk sesi pengguna."""
    now = datetime.now(UTC)
    exp = now + timedelta(minutes=settings.jwt_expire_minutes)
    payload: dict[str, object] = {
        "sub": str(user_id),
        "email": email,
        "peran": peran,
        "posko_id": posko_id,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str, settings: Settings) -> dict[str, object]:
    """Validasi dan dekode payload token JWT."""
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
        if "sub" not in payload or "peran" not in payload:
            raise AppError(
                "TOKEN_TIDAK_VALID",
                "Token otentikasi tidak lengkap atau tidak valid.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )
        return payload
    except JWTError as exc:
        raise AppError(
            "TOKEN_TIDAK_VALID",
            "Sesi login tidak valid atau telah kedaluwarsa. Silakan masuk kembali.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc


class LoginRateLimiter:
    """Pembatas laju percobaan login berbasis sliding-window di memori."""

    def __init__(self) -> None:
        self._attempts: dict[str, deque[float]] = defaultdict(deque)

    def check_and_record(self, key: str, max_attempts: int, window_sec: int) -> None:
        """Tolak permintaan dengan HTTP 429 jika melewati batas pada jendela waktu."""
        now = time.monotonic()
        cutoff = now - window_sec
        bucket = self._attempts[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_attempts:
            raise AppError(
                "TERLALU_BANYAK_PERMINTAAN",
                "Terlalu banyak percobaan login. Silakan tunggu satu menit sebelum mencoba lagi.",
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        bucket.append(now)

    def reset(self, key: str | None = None) -> None:
        """Kosongkan catatan percobaan (saat login sukses atau pada pengujian)."""
        if key is None:
            self._attempts.clear()
        else:
            self._attempts.pop(key, None)


login_rate_limiter = LoginRateLimiter()
