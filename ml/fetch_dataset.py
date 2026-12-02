"""Pengunduh dataset riil 3 tahun (26.280 jam) untuk Gunung Anak Krakatau.

Menggabungkan data kualitas udara CAMS/ECMWF (Open-Meteo Air Quality API) dan
data cuaca ERA5/ECMWF (Open-Meteo Historical Weather Archive API) untuk koordinat
kawah (-6.1021, 105.4230) dengan zona waktu Asia/Jakarta. Tidak membuat data sintetis.
"""

from __future__ import annotations

import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path

import httpx
import pandas as pd

ROOT_DIR = Path(__file__).resolve().parents[1]
RAW_CSV_PATH = ROOT_DIR / "data" / "raw" / "aqi_hourly.csv"
METADATA_PATH = ROOT_DIR / "data" / "raw" / "dataset_metadata.json"

LAT = -6.1021
LON = 105.4230
TIMEZONE = "Asia/Jakarta"

AQ_API_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
WEATHER_API_URL = "https://archive-api.open-meteo.com/v1/archive"

# 3 tahun tepat = 1.095 hari * 24 jam = 26.280 baris (aman dari jeda rilis ERA5)
CHUNKS: list[tuple[str, str]] = [
    ("2023-11-20", "2024-11-18"),
    ("2024-11-19", "2025-11-18"),
    ("2025-11-19", "2026-11-18"),
]


def _fetch_chunk(client: httpx.Client, start_date: str, end_date: str) -> pd.DataFrame:
    aq_resp = client.get(
        AQ_API_URL,
        params={
            "latitude": LAT,
            "longitude": LON,
            "start_date": start_date,
            "end_date": end_date,
            "hourly": "us_aqi,pm2_5,pm10,sulphur_dioxide,carbon_monoxide",
            "timezone": TIMEZONE,
        },
    )
    aq_resp.raise_for_status()
    aq_hourly = aq_resp.json()["hourly"]

    wx_resp = client.get(
        WEATHER_API_URL,
        params={
            "latitude": LAT,
            "longitude": LON,
            "start_date": start_date,
            "end_date": end_date,
            "hourly": "wind_speed_10m,temperature_2m,relative_humidity_2m",
            "wind_speed_unit": "kn",
            "timezone": TIMEZONE,
        },
    )
    wx_resp.raise_for_status()
    wx_hourly = wx_resp.json()["hourly"]

    df_aq = pd.DataFrame(
        {
            "waktu": aq_hourly["time"],
            "aqi_us": aq_hourly["us_aqi"],
            "pm25": aq_hourly["pm2_5"],
            "pm10": aq_hourly["pm10"],
            "so2": aq_hourly["sulphur_dioxide"],
            "co": aq_hourly["carbon_monoxide"],
        }
    )
    df_wx = pd.DataFrame(
        {
            "waktu": wx_hourly["time"],
            "wind_speed": wx_hourly["wind_speed_10m"],
            "temp_c": wx_hourly["temperature_2m"],
            "humidity_pct": wx_hourly["relative_humidity_2m"],
        }
    )
    return pd.merge(df_aq, df_wx, on="waktu", how="inner")


def fetch_real_dataset() -> Path:
    """Unduh dataset atmosfer + cuaca riil 3 tahun dan simpan ke data/raw/aqi_hourly.csv."""
    frames: list[pd.DataFrame] = []
    with httpx.Client(timeout=45.0, headers={"User-Agent": "KrakatauSentinel/1.0"}) as client:
        for start_date, end_date in CHUNKS:
            chunk = _fetch_chunk(client, start_date, end_date)
            frames.append(chunk)

    df = pd.concat(frames, ignore_index=True)
    df = df.drop_duplicates(subset=["waktu"]).sort_values("waktu").reset_index(drop=True)

    RAW_CSV_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(RAW_CSV_PATH, index=False)

    sha256 = hashlib.sha256(RAW_CSV_PATH.read_bytes()).hexdigest()
    null_counts = {col: int(df[col].isna().sum()) for col in df.columns}

    metadata = {
        "sumber_kualitas_udara": "Open-Meteo Air Quality API (CAMS/ECMWF)",
        "sumber_cuaca": "Open-Meteo Historical Weather API (ERA5/ECMWF)",
        "koordinat": {"latitude": LAT, "longitude": LON},
        "zona_waktu": TIMEZONE,
        "rentang_tanggal": {
            "mulai": str(df["waktu"].iloc[0]),
            "selesai": str(df["waktu"].iloc[-1]),
        },
        "jumlah_baris": int(len(df)),
        "satuan": {
            "aqi_us": "US-EPA AQI (0-500)",
            "pm25": "ug/m3",
            "pm10": "ug/m3",
            "so2": "ug/m3",
            "co": "ug/m3",
            "wind_speed": "knot",
            "temp_c": "degC",
            "humidity_pct": "%",
        },
        "jumlah_null_mentah": null_counts,
        "sha256": sha256,
        "diunduh_pada": datetime.now(UTC).isoformat(),
    }
    METADATA_PATH.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")
    return RAW_CSV_PATH


if __name__ == "__main__":
    path = fetch_real_dataset()
    print(f"Dataset riil berhasil disimpan ke {path}")
