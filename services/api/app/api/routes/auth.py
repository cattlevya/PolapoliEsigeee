"""Endpoint otentikasi login dan profil pengguna."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.errors import AppError
from app.core.security import create_access_token, login_rate_limiter, verify_password
from app.models.entities import Pengguna
from app.schemas.auth import LoginRequest, TokenResponse, UserMeResponse

router = APIRouter(prefix="/api/auth", tags=["Autentikasi"])


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Masuk sebagai operator BPBD atau petugas PIC",
)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> TokenResponse:
    """Verifikasi kredensial dan kembalikan token JWT berumur pendek."""
    client_host = request.client.host if request.client else "unknown"
    rate_key = f"{client_host}:{payload.email}"
    login_rate_limiter.check_and_record(
        rate_key,
        max_attempts=settings.login_rate_limit_max,
        window_sec=settings.login_rate_limit_window_sec,
    )

    user = db.scalar(select(Pengguna).where(Pengguna.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise AppError(
            "LOGIN_GAGAL",
            "Email atau kata sandi tidak sesuai.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    login_rate_limiter.reset(rate_key)
    token = create_access_token(
        user_id=user.id,
        email=user.email,
        peran=user.peran,  # type: ignore[arg-type]
        posko_id=user.posko_id,
        settings=settings,
    )
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.jwt_expire_minutes,
        pengguna=UserMeResponse(
            id=user.id,
            email=user.email,
            peran=user.peran,  # type: ignore[arg-type]
            posko_id=user.posko_id,
        ),
    )


@router.get(
    "/me",
    response_model=UserMeResponse,
    summary="Ambil profil pengguna aktif",
)
def get_me(user: Pengguna = Depends(get_current_user)) -> UserMeResponse:
    """Kembalikan informasi akun dan peran dari token JWT aktif."""
    return UserMeResponse(
        id=user.id,
        email=user.email,
        peran=user.peran,  # type: ignore[arg-type]
        posko_id=user.posko_id,
    )
