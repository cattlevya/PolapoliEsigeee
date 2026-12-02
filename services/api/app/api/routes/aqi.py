"""Endpoint kondisi atmosfer, prakiraan AQI H+1..H+3, riwayat, peringatan, dan ingest."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.errors import AppError
from app.models.entities import Pengguna, Posko, PrediksiAqi, TelemetriAtmosfer
from app.schemas.atmosfer import (
    AlertItem,
    AlertsResponse,
    AqiCurrentResponse,
    AqiForecastHorizon,
    AqiForecastResponse,
    AqiHistoryPoint,
    AqiHistoryResponse,
    IngestResultResponse,
)
from app.services.geo import (
    DEFAULT_RADIUS_AMAN_KM,
    jarak_ke_kawah_km,
    kategori_aqi_epa,
    klasifikasi_status,
    saran_aqi_epa,
)
from app.services.inference import LOOKBACK, predict_aqi_horizons
from app.services.ingest import _db_dt, ensure_utc, run_ingest_cycle

router = APIRouter(prefix="/api", tags=["Kualitas Udara & Peringatan"])


def _umur_menit(waktu: datetime) -> int:
    delta = datetime.now(UTC) - ensure_utc(waktu)
    return max(0, int(delta.total_seconds() // 60))


def _arah_tren(nilai_baru: float, nilai_pembanding: float) -> str:
    selisih = nilai_baru - nilai_pembanding
    if selisih >= 2.0:
        return "naik"
    if selisih <= -2.0:
        return "turun"
    return "stabil"


@router.get(
    "/aqi/current",
    response_model=AqiCurrentResponse,
    summary="Kondisi kualitas udara dan cuaca terkini",
)
def get_aqi_current(db: Session = Depends(get_db)) -> AqiCurrentResponse:
    """Ambil baris telemetri atmosfer paling baru beserta kategori US-EPA dan usia data."""
    latest = db.scalar(select(TelemetriAtmosfer).order_by(desc(TelemetriAtmosfer.waktu)).limit(1))
    if latest is None:
        raise AppError(
            "DATA_TIDAK_DITEMUKAN",
            "Data telemetri atmosfer belum tersedia di basis data.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    kategori, kode_warna = kategori_aqi_epa(latest.aqi_us)
    umur = _umur_menit(latest.waktu)
    return AqiCurrentResponse(
        waktu=ensure_utc(latest.waktu),
        aqi_us=round(latest.aqi_us, 1),
        kategori=kategori,
        kode_warna=kode_warna,
        saran=saran_aqi_epa(latest.aqi_us),
        pm25=round(latest.pm25, 2),
        pm10=round(latest.pm10, 2),
        so2=round(latest.so2, 2),
        co=round(latest.co, 2),
        wind_speed=round(latest.wind_speed, 2),
        temp_c=round(latest.temp_c, 1),
        humidity_pct=round(latest.humidity_pct, 1),
        sumber=latest.sumber,
        diinterpolasi=latest.diinterpolasi,
        umur_data_menit=umur,
        data_usang=umur > 120,
    )


@router.get(
    "/aqi/forecast",
    response_model=AqiForecastResponse,
    summary="Prakiraan AQI multi-step H+1, H+2, dan H+3",
)
def get_aqi_forecast(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AqiForecastResponse:
    """Kembalikan prakiraan H+1..H+3 terbaru, menghitung ulang bila belum ada di DB."""
    pred = db.scalar(select(PrediksiAqi).order_by(desc(PrediksiAqi.waktu_dasar)).limit(1))
    latest_rows = list(
        db.scalars(
            select(TelemetriAtmosfer).order_by(desc(TelemetriAtmosfer.waktu)).limit(LOOKBACK)
        )
    )
    if not latest_rows:
        raise AppError(
            "DATA_TIDAK_DITEMUKAN",
            "Data atmosfer belum cukup untuk menyusun prakiraan AQI.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    latest_tele = latest_rows[0]
    latest_waktu_utc = ensure_utc(latest_tele.waktu)

    if (
        pred is None
        or ensure_utc(pred.waktu_dasar) < latest_waktu_utc
        or (settings.model_mode == "mock" and pred.versi_model != "mock_dev_v1")
    ):
        if len(latest_rows) < LOOKBACK:
            raise AppError(
                "DATA_TIDAK_CUKUP",
                f"Dibutuhkan minimal {LOOKBACK} jam data historis untuk prakiraan LSTM.",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )
        window = list(reversed(latest_rows))
        h1, h2, h3, versi_model, is_demo = predict_aqi_horizons(window, settings)
        waktu_dasar_db = _db_dt(latest_waktu_utc, db)
        pred = PrediksiAqi(
            waktu_dasar=waktu_dasar_db,
            h1=h1,
            h2=h2,
            h3=h3,
            versi_model=versi_model,
        )
        db.add(pred)
        db.commit()
        db.refresh(pred)
    else:
        is_demo = settings.model_mode == "mock" or pred.versi_model == "mock_dev_v1"

    waktu_dasar = ensure_utc(pred.waktu_dasar)
    dibuat_pada = ensure_utc(pred.dibuat_pada)
    umur = _umur_menit(waktu_dasar)

    horizons: list[AqiForecastHorizon] = []
    pairs = [
        ("H+1", 1, pred.h1, latest_tele.aqi_us),
        ("H+2", 2, pred.h2, pred.h1),
        ("H+3", 3, pred.h3, pred.h2),
    ]
    for label, offset_jam, nilai, pembanding in pairs:
        kat, kode = kategori_aqi_epa(nilai)
        horizons.append(
            AqiForecastHorizon(
                horizon=label,  # type: ignore[arg-type]
                waktu_target=waktu_dasar + timedelta(hours=offset_jam),
                aqi_prediksi=round(nilai, 1),
                kategori=kat,
                kode_warna=kode,
                tren=_arah_tren(nilai, pembanding),  # type: ignore[arg-type]
            )
        )

    return AqiForecastResponse(
        waktu_dasar=waktu_dasar,
        dibuat_pada=dibuat_pada,
        versi_model=pred.versi_model,
        model_mode=settings.model_mode,
        is_demo=is_demo,
        data_usang=umur > 120,
        prakiraan=horizons,
    )


@router.get(
    "/aqi/history",
    response_model=AqiHistoryResponse,
    summary="Deret waktu aktual dan prakiraan AQI selaras",
)
def get_aqi_history(
    hours: int = Query(24, ge=1, le=168),
    db: Session = Depends(get_db),
) -> AqiHistoryResponse:
    """Ambil N jam terakhir data aktual beserta prediksi yang menargetkan tiap jam."""
    rows_desc = list(
        db.scalars(select(TelemetriAtmosfer).order_by(desc(TelemetriAtmosfer.waktu)).limit(hours))
    )
    rows = list(reversed(rows_desc))
    if not rows:
        return AqiHistoryResponse(hours=hours, jumlah_titik=0, data=[])

    start_utc = ensure_utc(rows[0].waktu) - timedelta(hours=3)
    preds = list(
        db.scalars(select(PrediksiAqi).where(PrediksiAqi.waktu_dasar >= _db_dt(start_utc, db)))
    )

    h1_by_target: dict[datetime, float] = {}
    h2_by_target: dict[datetime, float] = {}
    h3_by_target: dict[datetime, float] = {}
    for pred in preds:
        base = ensure_utc(pred.waktu_dasar).replace(minute=0, second=0, microsecond=0)
        h1_by_target[base + timedelta(hours=1)] = round(pred.h1, 1)
        h2_by_target[base + timedelta(hours=2)] = round(pred.h2, 1)
        h3_by_target[base + timedelta(hours=3)] = round(pred.h3, 1)

    points: list[AqiHistoryPoint] = []
    for row in rows:
        ts = ensure_utc(row.waktu).replace(minute=0, second=0, microsecond=0)
        points.append(
            AqiHistoryPoint(
                waktu=ensure_utc(row.waktu),
                aqi_aktual=round(row.aqi_us, 1),
                pm25=round(row.pm25, 2),
                pm10=round(row.pm10, 2),
                so2=round(row.so2, 2),
                co=round(row.co, 2),
                wind_speed=round(row.wind_speed, 2),
                temp_c=round(row.temp_c, 1),
                humidity_pct=round(row.humidity_pct, 1),
                h1_prediksi=h1_by_target.get(ts),
                h2_prediksi=h2_by_target.get(ts),
                h3_prediksi=h3_by_target.get(ts),
                diinterpolasi=row.diinterpolasi,
            )
        )

    return AqiHistoryResponse(hours=hours, jumlah_titik=len(points), data=points)


@router.get(
    "/alerts",
    response_model=AlertsResponse,
    summary="Peringatan dini turunan dari prakiraan AQI, usia data, dan status posko",
)
def get_alerts(
    radius_aman: float = Query(DEFAULT_RADIUS_AMAN_KM, ge=1.0, le=100.0),
    db: Session = Depends(get_db),
) -> AlertsResponse:
    """Hasilkan daftar peringatan terurut tingkat keparahan tanpa fabrikasi."""
    alerts: list[AlertItem] = []
    now = datetime.now(UTC)

    latest_tele = db.scalar(
        select(TelemetriAtmosfer).order_by(desc(TelemetriAtmosfer.waktu)).limit(1)
    )
    if latest_tele is None:
        alerts.append(
            AlertItem(
                id="telemetri-kosong",
                tingkat="waspada",
                judul="Data atmosfer belum tersedia",
                pesan="Belum ada catatan kualitas udara yang tersimpan di sistem.",
                waktu=now,
                sumber="Telemetri",
            )
        )
    else:
        umur = _umur_menit(latest_tele.waktu)
        if umur > 120:
            alerts.append(
                AlertItem(
                    id="data-usang",
                    tingkat="waspada",
                    judul="Data atmosfer perlu pembaruan (usang)",
                    pesan=(
                        f"Pembacaan terakhir berumur {umur} menit. "
                        "Sistem tetap menampilkan data terakhir yang tersedia."
                    ),
                    waktu=ensure_utc(latest_tele.waktu),
                    sumber="Ingest Otomatis",
                )
            )
        if latest_tele.aqi_us >= 151:
            alerts.append(
                AlertItem(
                    id="aqi-aktual-tinggi",
                    tingkat="darurat",
                    judul=f"Kualitas udara saat ini Tidak Sehat (AQI {round(latest_tele.aqi_us)})",
                    pesan=saran_aqi_epa(latest_tele.aqi_us),
                    waktu=ensure_utc(latest_tele.waktu),
                    sumber="AQI Wilayah",
                )
            )

    latest_pred = db.scalar(select(PrediksiAqi).order_by(desc(PrediksiAqi.waktu_dasar)).limit(1))
    if latest_pred is not None:
        max_h = max(latest_pred.h1, latest_pred.h2, latest_pred.h3)
        if max_h >= 151:
            alerts.append(
                AlertItem(
                    id="aqi-prakiraan-darurat",
                    tingkat="darurat",
                    judul=f"Prakiraan lonjakan AQI hingga {round(max_h)} dalam 3 jam ke depan",
                    pesan=(
                        "Siapkan distribusi masker N95 dan tutup ventilasi posko terdampak angin."
                    ),
                    waktu=ensure_utc(latest_pred.dibuat_pada),
                    sumber="Prakiraan LSTM",
                )
            )
        elif max_h >= 101:
            alerts.append(
                AlertItem(
                    id="aqi-prakiraan-sensitif",
                    tingkat="waspada",
                    judul=f"AQI diperkirakan mencapai {round(max_h)} (kelompok sensitif)",
                    pesan=(
                        "Prioritaskan perlindungan anak, lansia, "
                        "dan pengungsi dengan gangguan napas."
                    ),
                    waktu=ensure_utc(latest_pred.dibuat_pada),
                    sumber="Prakiraan LSTM",
                )
            )

    poskos = list(db.scalars(select(Posko)))
    berisiko = 0
    kritis_logistik = 0
    for posko in poskos:
        jarak = jarak_ke_kawah_km(posko.latitude, posko.longitude)
        st = klasifikasi_status(
            jarak_kawah=jarak,
            kapasitas_total=posko.kapasitas_total,
            jumlah_pengungsi=posko.jumlah_pengungsi,
            status_logistik=posko.status_logistik,
            radius_aman_km=radius_aman,
        )
        if st == "Berisiko":
            berisiko += 1
        if posko.status_logistik == "Kritis":
            kritis_logistik += 1

    if berisiko > 0:
        alerts.append(
            AlertItem(
                id="posko-berisiko-krb",
                tingkat="waspada",
                judul=f"{berisiko} posko berada di dalam radius aman {radius_aman:g} km",
                pesan=(
                    "Posko berstatus Berisiko dikecualikan dari rekomendasi alokasi pengungsi baru."
                ),
                waktu=now,
                sumber="Analisis Spasial",
            )
        )
    if kritis_logistik > 0:
        alerts.append(
            AlertItem(
                id="logistik-kritis",
                tingkat="darurat",
                judul=f"{kritis_logistik} posko melaporkan status logistik Kritis",
                pesan=(
                    "Segera koordinasikan pengiriman logistik dan medis dengan PIC posko terkait."
                ),
                waktu=now,
                sumber="Operasional Posko",
            )
        )

    if not alerts:
        alerts.append(
            AlertItem(
                id="kondisi-terpantau-aman",
                tingkat="info",
                judul="Seluruh indikator kualitas udara dan posko dalam batas aman",
                pesan="Pembaruan telemetri Open-Meteo berjalan berkala setiap jam.",
                waktu=now,
                sumber="Krakatau Sentinel",
            )
        )

    order = {"darurat": 0, "waspada": 1, "info": 2}
    alerts.sort(key=lambda item: order[item.tingkat])
    return AlertsResponse(jumlah=len(alerts), alerts=alerts)


@router.post(
    "/ingest/refresh",
    response_model=IngestResultResponse,
    summary="Ambil data Open-Meteo terbaru dan perbarui prakiraan LSTM secara manual (BPBD)",
)
def refresh_ingest_manual(
    _user: Pengguna = Depends(require_role("bpbd")),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> IngestResultResponse:
    """Picu pengambilan data atmosfer terbaru Open-Meteo serta inferensi ulang H+1..H+3."""
    res = run_ingest_cycle(db, settings)
    return IngestResultResponse(**res)  # type: ignore[arg-type]
