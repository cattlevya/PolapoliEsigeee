"""Endpoint metrik evaluasi model LSTM (khusus BPBD)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends

from app.api.deps import require_role
from app.core.config import Settings, get_settings
from app.models.entities import Pengguna
from app.services.inference import read_model_metrics

router = APIRouter(prefix="/api/model", tags=["Performa Model"])


@router.get(
    "/metrics",
    summary="Baca metrik evaluasi dan konfigurasi model LSTM (khusus BPBD)",
)
def get_model_metrics(
    _user: Pengguna = Depends(require_role("bpbd")),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    """Kembalikan isi metrics.json dan config.json secara apa adanya tanpa rekayasa."""
    return read_model_metrics(settings)
