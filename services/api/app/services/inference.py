"""Layanan inferensi model LSTM multi-step (H+1..H+3) dan pembaca metrik model."""

from __future__ import annotations

import json
import pickle
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np

from app.core.config import Settings
from app.core.errors import AppError
from app.models.entities import TelemetriAtmosfer

FEATURE_COLS = [
    "aqi_us",
    "pm25",
    "pm10",
    "so2",
    "co",
    "wind_speed",
    "temp_c",
    "humidity_pct",
]
LOOKBACK = 24


@dataclass(frozen=True)
class ModelBundle:
    """Bundel artefak terlatih Keras + scaler untuk inferensi real-time."""

    model: Any
    scaler_x: Any
    scaler_y: Any
    versi_model: str


@lru_cache(maxsize=2)
def _load_bundle_cached(artifacts_dir_str: str) -> ModelBundle:
    import tensorflow as tf

    artifacts_dir = Path(artifacts_dir_str)
    model_path = artifacts_dir / "model.keras"
    scaler_x_path = artifacts_dir / "scaler_x.pkl"
    scaler_y_path = artifacts_dir / "scaler_y.pkl"
    config_path = artifacts_dir / "config.json"

    if not (model_path.exists() and scaler_x_path.exists() and scaler_y_path.exists()):
        raise FileNotFoundError(f"Artefak model LSTM tidak lengkap di '{artifacts_dir}'.")

    model = tf.keras.models.load_model(model_path)
    with scaler_x_path.open("rb") as f:
        scaler_x = pickle.load(f)
    with scaler_y_path.open("rb") as f:
        scaler_y = pickle.load(f)

    versi_model = "lstm_aqi_v1"
    if config_path.exists():
        cfg_data = json.loads(config_path.read_text(encoding="utf-8"))
        versi_model = str(cfg_data.get("versi_model", versi_model))

    return ModelBundle(
        model=model,
        scaler_x=scaler_x,
        scaler_y=scaler_y,
        versi_model=versi_model,
    )


def clear_model_cache() -> None:
    """Bersihkan cache model (berguna saat pengujian atau reload artefak)."""
    _load_bundle_cached.cache_clear()


def predict_aqi_horizons(
    rows_24: list[TelemetriAtmosfer],
    settings: Settings,
) -> tuple[float, float, float, str, bool]:
    """Hitung prakiraan AQI (H+1, H+2, H+3) dari tepat 24 jam data berurutan.

    Mengembalikan tuple: `(h1, h2, h3, versi_model, is_demo)`.
    """
    if len(rows_24) < LOOKBACK:
        raise ValueError(f"Minimal {LOOKBACK} jam data atmosfer dibutuhkan untuk inferensi.")

    window = rows_24[-LOOKBACK:]

    if settings.model_mode == "mock":
        last_aqi = float(window[-1].aqi_us)
        prev_aqi = float(window[-2].aqi_us)
        delta = max(-8.0, min(8.0, (last_aqi - prev_aqi) * 0.5))
        h1 = round(max(0.0, min(500.0, last_aqi + delta)), 2)
        h2 = round(max(0.0, min(500.0, last_aqi + delta * 1.4)), 2)
        h3 = round(max(0.0, min(500.0, last_aqi + delta * 1.7)), 2)
        return (h1, h2, h3, "mock_dev_v1", True)

    bundle = _load_bundle_cached(str(settings.resolved_artifacts_dir.resolve()))
    matrix = np.array(
        [[float(getattr(row, col)) for col in FEATURE_COLS] for row in window],
        dtype=np.float32,
    )
    scaled_x = bundle.scaler_x.transform(matrix).reshape(1, LOOKBACK, len(FEATURE_COLS))
    pred_scaled = bundle.model.predict(scaled_x, verbose=0)
    pred_aqi = bundle.scaler_y.inverse_transform(pred_scaled.reshape(-1, 1)).reshape(3)
    clipped = [round(float(max(0.0, min(500.0, val))), 2) for val in pred_aqi]
    return (clipped[0], clipped[1], clipped[2], bundle.versi_model, False)


def read_model_metrics(settings: Settings) -> dict[str, Any]:
    """Baca metrics.json dan config.json resmi hasil evaluasi ML."""
    artifacts_dir = settings.resolved_artifacts_dir
    metrics_path = artifacts_dir / "metrics.json"
    config_path = artifacts_dir / "config.json"

    if not metrics_path.exists():
        raise AppError(
            "METRIK_TIDAK_DITEMUKAN",
            "Berkas metrics.json belum tersedia. Jalankan pipeline evaluasi ML terlebih dahulu.",
            status_code=404,
        )

    metrics = json.loads(metrics_path.read_text(encoding="utf-8"))
    config = json.loads(config_path.read_text(encoding="utf-8")) if config_path.exists() else {}
    return {
        "metrik": metrics,
        "konfigurasi": config,
    }
