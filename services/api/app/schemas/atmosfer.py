"""Skema respons atmosfer, prakiraan AQI, riwayat, peringatan, dan ingest."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class AqiCurrentResponse(BaseModel):
    """Kondisi kualitas udara dan cuaca terkini di Selat Sunda."""

    waktu: datetime
    aqi_us: float
    kategori: str
    kode_warna: str
    saran: str
    pm25: float
    pm10: float
    so2: float
    co: float
    wind_speed: float
    temp_c: float
    humidity_pct: float
    sumber: str
    diinterpolasi: bool
    umur_data_menit: int
    data_usang: bool
    label_cakupan: str = "AQI wilayah (Selat Sunda)"


class AqiForecastHorizon(BaseModel):
    """Satu langkah prakiraan AQI (H+1, H+2, atau H+3)."""

    horizon: Literal["H+1", "H+2", "H+3"]
    waktu_target: datetime
    aqi_prediksi: float
    kategori: str
    kode_warna: str
    tren: Literal["naik", "turun", "stabil"]


class AqiForecastResponse(BaseModel):
    """Prakiraan multi-step AQI LSTM untuk H+1 hingga H+3."""

    waktu_dasar: datetime
    dibuat_pada: datetime
    versi_model: str
    model_mode: str
    is_demo: bool
    data_usang: bool
    label_cakupan: str = "AQI wilayah (Selat Sunda)"
    prakiraan: list[AqiForecastHorizon]


class AqiHistoryPoint(BaseModel):
    """Titik deret waktu aktual dan prediksi selaras untuk grafik."""

    waktu: datetime
    aqi_aktual: float
    pm25: float
    pm10: float
    so2: float
    co: float
    wind_speed: float
    temp_c: float
    humidity_pct: float
    h1_prediksi: float | None = None
    h2_prediksi: float | None = None
    h3_prediksi: float | None = None
    diinterpolasi: bool = False


class AqiHistoryResponse(BaseModel):
    """Deret waktu historis kualitas udara dan prediksi."""

    hours: int
    jumlah_titik: int
    data: list[AqiHistoryPoint]


class AlertItem(BaseModel):
    """Item peringatan turunan untuk warga maupun operator."""

    id: str
    tingkat: Literal["darurat", "waspada", "info"]
    judul: str
    pesan: str
    waktu: datetime
    sumber: str


class AlertsResponse(BaseModel):
    """Daftar peringatan aktif sistem."""

    jumlah: int
    alerts: list[AlertItem]


class IngestResultResponse(BaseModel):
    """Hasil satu siklus pengambilan data terbaru Open-Meteo & inferensi."""

    sukses: bool
    baris_diambil: int
    baris_disimpan: int
    waktu_terbaru: datetime | None = None
    prediksi_tersimpan: bool = False
    versi_model: str | None = None
    pesan: str
