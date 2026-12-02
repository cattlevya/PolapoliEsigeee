"""Skema otentikasi dan profil pengguna."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator


class LoginRequest(BaseModel):
    """Permintaan masuk menggunakan email dan kata sandi."""

    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@", 1)[1]:
            raise ValueError("Format email tidak valid.")
        return cleaned


class UserMeResponse(BaseModel):
    """Informasi profil pengguna terautentikasi."""

    id: int
    email: str
    peran: Literal["bpbd", "pic"]
    posko_id: int | None


class TokenResponse(BaseModel):
    """Respons token JWT setelah berhasil login."""

    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    pengguna: UserMeResponse
