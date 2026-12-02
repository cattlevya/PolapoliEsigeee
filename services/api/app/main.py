"""Titik masuk utama aplikasi FastAPI Krakatau Sentinel beserta penjadwal ingest."""

from __future__ import annotations

import json
import logging
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from pathlib import Path

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import desc, select, text
from sqlalchemy.orm import Session
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response

from app.api.routes import aqi, auth, model_metrics, posko, zona
from app.core.config import Settings, get_settings
from app.core.database import SessionLocal, get_db
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging
from app.models.entities import TelemetriAtmosfer
from app.services.ingest import bootstrap_telemetry_if_empty, ensure_utc, run_ingest_cycle

logger = logging.getLogger(__name__)


class HealthResponse(BaseModel):
    """Skema respons pemeriksaan kesehatan layanan."""

    status: str
    database: str
    umur_data_menit: int | None
    versi_model: str
    model_mode: str
    scheduler_aktif: bool = False


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Sisipkan header keamanan HTTP dasar pada setiap respons API."""

    async def dispatch(self, request: Request, call_next) -> Response:  # type: ignore[override]
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response


def _read_model_version(artifacts_dir: Path) -> str:
    config_path = artifacts_dir / "config.json"
    if not config_path.exists():
        return "belum-dilatih"
    try:
        data = json.loads(config_path.read_text(encoding="utf-8"))
        return str(data.get("versi_model", "tidak-diketahui"))
    except Exception:
        return "tidak-diketahui"


def _scheduled_ingest_job() -> None:
    settings = get_settings()
    with SessionLocal() as db:
        run_ingest_cycle(db, settings)


def create_app(settings_override: Settings | None = None) -> FastAPI:
    """Bangun dan konfigurasikan instance FastAPI beserta router dan scheduler."""
    settings = settings_override or get_settings()
    configure_logging(settings.log_level)

    @asynccontextmanager
    async def lifespan(app_instance: FastAPI):
        scheduler: BackgroundScheduler | None = None
        if settings.enable_scheduler:
            try:
                with SessionLocal() as db:
                    bootstrap_telemetry_if_empty(db, settings)
            except Exception as exc:
                logger.warning("Lewati bootstrap telemetri awal: %s", exc)

            scheduler = BackgroundScheduler(timezone="Asia/Jakarta")
            scheduler.add_job(
                _scheduled_ingest_job,
                trigger=CronTrigger(minute=5),
                id="open_meteo_hourly_ingest",
                replace_existing=True,
                max_instances=1,
            )
            scheduler.start()
            app_instance.state.scheduler = scheduler
            logger.info("Penjadwal ingest Open-Meteo tiap jam (menit :05 WIB) aktif.")
        else:
            app_instance.state.scheduler = None

        try:
            yield
        finally:
            if scheduler is not None and scheduler.running:
                scheduler.shutdown(wait=False)

    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="API WebGIS Posko Evakuasi dan Peramalan AQI Multi-Step Gunung Anak Krakatau",
        lifespan=lifespan,
    )

    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    register_exception_handlers(application)

    application.include_router(auth.router)
    application.include_router(posko.router)
    application.include_router(zona.router)
    application.include_router(aqi.router)
    application.include_router(model_metrics.router)

    @application.get("/api/health", response_model=HealthResponse, tags=["Sistem"])
    def health_check(
        request: Request,
        db: Session = Depends(get_db),
        cfg: Settings = Depends(get_settings),
    ) -> HealthResponse:
        db_status = "terhubung"
        umur_menit: int | None = None
        try:
            db.execute(text("SELECT 1"))
            latest = db.scalar(
                select(TelemetriAtmosfer).order_by(desc(TelemetriAtmosfer.waktu)).limit(1)
            )
            if latest is not None:
                delta = datetime.now(UTC) - ensure_utc(latest.waktu)
                umur_menit = max(0, int(delta.total_seconds() // 60))
        except Exception:
            db_status = "terputus"

        scheduler = getattr(request.app.state, "scheduler", None)
        scheduler_aktif = bool(scheduler and scheduler.running)

        return HealthResponse(
            status="ok" if db_status == "terhubung" else "terdegradasi",
            database=db_status,
            umur_data_menit=umur_menit,
            versi_model=_read_model_version(cfg.resolved_artifacts_dir),
            model_mode=cfg.model_mode,
            scheduler_aktif=scheduler_aktif,
        )

    return application


app = create_app()
