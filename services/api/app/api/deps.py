"""Dependency otentikasi JWT dan otorisasi peran RBAC."""

from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.errors import AppError
from app.core.security import decode_access_token
from app.models.entities import Pengguna

_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Pengguna:
    """Ambil pengguna aktif dari header Authorization: Bearer <token>."""
    if credentials is None or not credentials.credentials:
        raise AppError(
            "TIDAK_TERAUTENTIKASI",
            "Autentikasi diperlukan. Sertakan token Bearer yang valid.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    payload = decode_access_token(credentials.credentials, settings)
    try:
        user_id = int(str(payload["sub"]))
    except ValueError as exc:
        raise AppError(
            "TOKEN_TIDAK_VALID",
            "Identitas pengguna pada token tidak valid.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    user = db.get(Pengguna, user_id)
    if user is None:
        raise AppError(
            "TIDAK_TERAUTENTIKASI",
            "Akun pengguna tidak ditemukan atau telah dinonaktifkan.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    return user


def require_role(*allowed_roles: str) -> Callable[..., Pengguna]:
    """Dependency pabrik untuk membatasi akses berdasarkan peran ('bpbd', 'pic')."""

    def _checker(user: Pengguna = Depends(get_current_user)) -> Pengguna:
        if user.peran not in allowed_roles:
            raise AppError(
                "AKSES_DITOLAK",
                "Peran akun Anda tidak memiliki izin untuk mengakses sumber daya ini.",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        return user

    return _checker
