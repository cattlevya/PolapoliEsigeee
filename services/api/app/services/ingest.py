"""Layanan pengambilan data atmosfer terbaru Open-Meteo (CAMS + ERA5) & auto-inferensi."""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from zoneinfo import ZoneInfo

import httpx
import pandas as pd
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.entities import PrediksiAqi, TelemetriAtmosfer
from app.services.geo import CRATER_LAT, CRATER_LON
from app.services.inference import FEATURE_COLS, LOOKBACK, predict_aqi_horizons

logger = logging.getLogger(__name__)

AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
WEATHER_FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
JAKARTA_TZ = ZoneInfo("Asia/Jakarta")


def ensure_utc(dt: datetime) -> datetime:
    """Pastikan datetime memiliki timezone UTC (kompatibel SQLite & PostgreSQL)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _db_dt(dt: datetime, db: Session) -> datetime:
    """Sesuaikan representasi UTC datetime dengan dialek database (SQLite vs PostgreSQL)."""
    utc_dt = ensure_utc(dt)
    if db.bind is not None and db.bind.dialect.name == "sqlite":
        return utc_dt.replace(tzinfo=None)
    return utc_dt


def fetch_latest_open_meteo(
    client: httpx.Client | None = None,
    timeout_sec: float = 15.0,
) -> list[dict[str, object]]:
    """Ambil data per jam terbaru (48 jam terakhir s.d. jam berjalan WIB) dari Open-Meteo."""
    own_client = client is None
    http = client or httpx.Client(timeout=timeout_sec)

    try:
        aq_res = http.get(
            AIR_QUALITY_URL,
            params={
                "latitude": CRATER_LAT,
                "longitude": CRATER_LON,
                "hourly": "us_aqi,pm2_5,pm10,sulphur_dioxide,carbon_monoxide",
                "past_days": 2,
                "forecast_days": 1,
                "timezone": "Asia/Jakarta",
            },
        )
        aq_res.raise_for_status()
        wx_res = http.get(
            WEATHER_FORECAST_URL,
            params={
                "latitude": CRATER_LAT,
                "longitude": CRATER_LON,
                "hourly": "wind_speed_10m,temperature_2m,relative_humidity_2m",
                "wind_speed_unit": "kn",
                "past_days": 2,
                "forecast_days": 1,
                "timezone": "Asia/Jakarta",
            },
        )
        wx_res.raise_for_status()
    finally:
        if own_client:
            http.close()

    aq_hourly = aq_res.json().get("hourly", {})
    wx_hourly = wx_res.json().get("hourly", {})

    df_aq = pd.DataFrame(
        {
            "waktu": aq_hourly.get("time", []),
            "aqi_us": aq_hourly.get("us_aqi", []),
            "pm25": aq_hourly.get("pm2_5", []),
            "pm10": aq_hourly.get("pm10", []),
            "so2": aq_hourly.get("sulphur_dioxide", []),
            "co": aq_hourly.get("carbon_monoxide", []),
        }
    )
    df_wx = pd.DataFrame(
        {
            "waktu": wx_hourly.get("time", []),
            "wind_speed": wx_hourly.get("wind_speed_10m", []),
            "temp_c": wx_hourly.get("temperature_2m", []),
            "humidity_pct": wx_hourly.get("relative_humidity_2m", []),
        }
    )

    if df_aq.empty or df_wx.empty:
        return []

    df = pd.merge(df_aq, df_wx, on="waktu", how="inner")
    df["waktu_dt"] = pd.to_datetime(df["waktu"]).dt.tz_localize(JAKARTA_TZ)

    now_wib = datetime.now(JAKARTA_TZ).replace(minute=0, second=0, microsecond=0)
    df = df[df["waktu_dt"] <= now_wib].sort_values("waktu_dt").copy()

    # Buang baris paling akhir bila seluruh kolom polutan masih null pada jam berjalan
    for col in FEATURE_COLS:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df = df.dropna(subset=["aqi_us", "pm25"], how="all")
    if df.empty:
        return []

    null_mask = df[FEATURE_COLS].isna().any(axis=1)
    df = df.set_index("waktu_dt")
    df[FEATURE_COLS] = df[FEATURE_COLS].interpolate(method="time", limit=3, limit_area="inside")
    df["diinterpolasi"] = null_mask.values
    df = df.dropna(subset=FEATURE_COLS).reset_index()

    records: list[dict[str, object]] = []
    for row in df.to_dict(orient="records"):
        dt_utc = row["waktu_dt"].to_pydatetime().astimezone(UTC)
        records.append(
            {
                "waktu": dt_utc,
                "aqi_us": float(row["aqi_us"]),
                "pm25": float(row["pm25"]),
                "pm10": float(row["pm10"]),
                "so2": float(row["so2"]),
                "co": float(row["co"]),
                "wind_speed": float(row["wind_speed"]),
                "temp_c": float(row["temp_c"]),
                "humidity_pct": float(row["humidity_pct"]),
                "sumber": "Open-Meteo CAMS+Forecast",
                "diinterpolasi": bool(row["diinterpolasi"]),
            }
        )
    return records


def _upsert_telemetry_and_predict(
    db: Session,
    records: list[dict[str, object]],
    settings: Settings,
) -> tuple[int, datetime | None, bool, str | None]:
    disimpan = 0
    for rec in records:
        waktu_utc = _db_dt(rec["waktu"], db)  # type: ignore[arg-type]
        existing = db.get(TelemetriAtmosfer, waktu_utc)
        if existing is None:
            db.add(
                TelemetriAtmosfer(
                    waktu=waktu_utc,
                    aqi_us=float(rec["aqi_us"]),  # type: ignore[arg-type]
                    pm25=float(rec["pm25"]),  # type: ignore[arg-type]
                    pm10=float(rec["pm10"]),  # type: ignore[arg-type]
                    so2=float(rec["so2"]),  # type: ignore[arg-type]
                    co=float(rec["co"]),  # type: ignore[arg-type]
                    wind_speed=float(rec["wind_speed"]),  # type: ignore[arg-type]
                    temp_c=float(rec["temp_c"]),  # type: ignore[arg-type]
                    humidity_pct=float(rec["humidity_pct"]),  # type: ignore[arg-type]
                    sumber=str(rec["sumber"]),
                    diinterpolasi=bool(rec["diinterpolasi"]),
                )
            )
            disimpan += 1
        else:
            existing.aqi_us = float(rec["aqi_us"])  # type: ignore[arg-type]
            existing.pm25 = float(rec["pm25"])  # type: ignore[arg-type]
            existing.pm10 = float(rec["pm10"])  # type: ignore[arg-type]
            existing.so2 = float(rec["so2"])  # type: ignore[arg-type]
            existing.co = float(rec["co"])  # type: ignore[arg-type]
            existing.wind_speed = float(rec["wind_speed"])  # type: ignore[arg-type]
            existing.temp_c = float(rec["temp_c"])  # type: ignore[arg-type]
            existing.humidity_pct = float(rec["humidity_pct"])  # type: ignore[arg-type]
            existing.sumber = str(rec["sumber"])
            existing.diinterpolasi = bool(rec["diinterpolasi"])

    db.commit()

    latest_desc = list(
        db.scalars(
            select(TelemetriAtmosfer).order_by(desc(TelemetriAtmosfer.waktu)).limit(LOOKBACK)
        )
    )
    if len(latest_desc) < LOOKBACK:
        waktu_terbaru = ensure_utc(latest_desc[0].waktu) if latest_desc else None
        return (disimpan, waktu_terbaru, False, None)

    window_rows = list(reversed(latest_desc))
    waktu_dasar_raw = ensure_utc(window_rows[-1].waktu)
    waktu_dasar_db = _db_dt(waktu_dasar_raw, db)
    h1, h2, h3, versi_model, _is_demo = predict_aqi_horizons(window_rows, settings)

    existing_pred = db.scalar(select(PrediksiAqi).where(PrediksiAqi.waktu_dasar == waktu_dasar_db))
    if existing_pred is None:
        db.add(
            PrediksiAqi(
                waktu_dasar=waktu_dasar_db,
                h1=h1,
                h2=h2,
                h3=h3,
                versi_model=versi_model,
            )
        )
    else:
        existing_pred.h1 = h1
        existing_pred.h2 = h2
        existing_pred.h3 = h3
        existing_pred.versi_model = versi_model
        existing_pred.dibuat_pada = datetime.now(UTC)

    db.commit()
    return (disimpan, waktu_dasar_raw, True, versi_model)


def run_ingest_cycle(
    db: Session,
    settings: Settings,
    client: httpx.Client | None = None,
) -> dict[str, object]:
    """Jalankan satu siklus ambil data Open-Meteo + inferensi LSTM secara tahan-gagal."""
    try:
        records = fetch_latest_open_meteo(client=client, timeout_sec=settings.ingest_timeout_sec)
        if not records:
            logger.warning("Ingest Open-Meteo mengembalikan 0 baris; data lama dipertahankan.")
            return {
                "sukses": False,
                "baris_diambil": 0,
                "baris_disimpan": 0,
                "waktu_terbaru": None,
                "prediksi_tersimpan": False,
                "versi_model": None,
                "pesan": "Sumber Open-Meteo tidak mengembalikan data baru.",
            }

        disimpan, waktu_terbaru, pred_ok, versi = _upsert_telemetry_and_predict(
            db, records, settings
        )
        logger.info(
            "Ingest Open-Meteo selesai: diambil=%d baru=%d prediksi=%s",
            len(records),
            disimpan,
            pred_ok,
        )
        return {
            "sukses": True,
            "baris_diambil": len(records),
            "baris_disimpan": disimpan,
            "waktu_terbaru": waktu_terbaru,
            "prediksi_tersimpan": pred_ok,
            "versi_model": versi,
            "pesan": "Data atmosfer terbaru dan prakiraan AQI berhasil diperbarui.",
        }
    except Exception as exc:
        db.rollback()
        logger.error("Gagal menjalankan ingest Open-Meteo: %s", exc)
        return {
            "sukses": False,
            "baris_diambil": 0,
            "baris_disimpan": 0,
            "waktu_terbaru": None,
            "prediksi_tersimpan": False,
            "versi_model": None,
            "pesan": f"Gagal mengambil data eksternal; data terakhir dipertahankan ({exc}).",
        }


def bootstrap_telemetry_if_empty(db: Session, settings: Settings) -> int:
    """Isi 72 jam terakhir dari CSV historis nyata bila tabel telemetri masih kosong."""
    count = db.scalar(select(func.count()).select_from(TelemetriAtmosfer)) or 0
    if count >= LOOKBACK:
        return 0

    csv_path = settings.resolved_raw_csv_path
    if not csv_path.exists():
        return 0

    df = pd.read_csv(csv_path).tail(72).copy()
    df["waktu_dt"] = pd.to_datetime(df["waktu"]).dt.tz_localize(JAKARTA_TZ)
    records = []
    for row in df.to_dict(orient="records"):
        records.append(
            {
                "waktu": row["waktu_dt"].to_pydatetime().astimezone(UTC),
                "aqi_us": float(row["aqi_us"]),
                "pm25": float(row["pm25"]),
                "pm10": float(row["pm10"]),
                "so2": float(row["so2"]),
                "co": float(row["co"]),
                "wind_speed": float(row["wind_speed"]),
                "temp_c": float(row["temp_c"]),
                "humidity_pct": float(row["humidity_pct"]),
                "sumber": "Arsip CAMS+ERA5 Open-Meteo",
                "diinterpolasi": False,
            }
        )
    disimpan, _, _, _ = _upsert_telemetry_and_predict(db, records, settings)
    logger.info("Bootstrap historis memuat %d baris awal dari %s.", disimpan, csv_path.name)
    return disimpan
