from datetime import UTC, datetime

from geoalchemy2 import Geometry
from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Computed,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.config import get_settings
from app.core.database import Base

_IS_SQLITE = get_settings().is_sqlite
_GEOM_TYPE = String(120) if _IS_SQLITE else Geometry(geometry_type="POINT", srid=4326)


def point_wkt(lat: float, lon: float) -> str:
    """Format koordinat ke WKT POINT(lon lat) sesuai EPSG:4326."""
    return f"POINT({lon:.6f} {lat:.6f})" if _IS_SQLITE else f"SRID=4326;POINT({lon:.6f} {lat:.6f})"


class Posko(Base):
    """Tabel posko evakuasi beserta kapasitas dan lokasi geografis."""

    __tablename__ = "posko"
    __table_args__ = (
        CheckConstraint("kapasitas_total > 0", name="ck_posko_kapasitas_positif"),
        CheckConstraint("jumlah_pengungsi >= 0", name="ck_posko_pengungsi_nonnegatif"),
        CheckConstraint(
            "jumlah_pengungsi <= kapasitas_total",
            name="ck_posko_pengungsi_maks_kapasitas",
        ),
        CheckConstraint(
            "status_logistik IN ('Aman', 'Menipis', 'Kritis')",
            name="ck_posko_status_logistik",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    nama_posko: Mapped[str] = mapped_column(String(150), nullable=False)
    wilayah: Mapped[str] = mapped_column(String(100), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    geom: Mapped[str] = mapped_column(_GEOM_TYPE, nullable=False)
    kapasitas_total: Mapped[int] = mapped_column(Integer, nullable=False)
    jumlah_pengungsi: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sisa_kapasitas: Mapped[int] = mapped_column(
        Integer,
        Computed("kapasitas_total - jumlah_pengungsi", persisted=True),
        nullable=False,
    )
    status_logistik: Mapped[str] = mapped_column(String(20), nullable=False, default="Aman")
    fasilitas_medis: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    kontak_pic: Mapped[str] = mapped_column(String(50), nullable=False)
    catatan: Mapped[str | None] = mapped_column(Text, nullable=True)
    diperbarui_pada: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(UTC),
    )
    is_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    audit_logs: Mapped[list["AuditPosko"]] = relationship(
        back_populates="posko", cascade="all, delete-orphan"
    )


class TelemetriAtmosfer(Base):
    """Deret waktu kondisi kualitas udara dan cuaca per jam di Selat Sunda."""

    __tablename__ = "telemetri_atmosfer"

    waktu: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True)
    aqi_us: Mapped[float] = mapped_column(Float, nullable=False)
    pm25: Mapped[float] = mapped_column(Float, nullable=False)
    pm10: Mapped[float] = mapped_column(Float, nullable=False)
    so2: Mapped[float] = mapped_column(Float, nullable=False)
    co: Mapped[float] = mapped_column(Float, nullable=False)
    wind_speed: Mapped[float] = mapped_column(Float, nullable=False)
    temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    humidity_pct: Mapped[float] = mapped_column(Float, nullable=False)
    sumber: Mapped[str] = mapped_column(String(100), nullable=False)
    diinterpolasi: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class PrediksiAqi(Base):
    """Hasil peramalan AQI LSTM untuk horizon H+1, H+2, dan H+3."""

    __tablename__ = "prediksi_aqi"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    waktu_dasar: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    h1: Mapped[float] = mapped_column(Float, nullable=False)
    h2: Mapped[float] = mapped_column(Float, nullable=False)
    h3: Mapped[float] = mapped_column(Float, nullable=False)
    versi_model: Mapped[str] = mapped_column(String(50), nullable=False)
    dibuat_pada: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(UTC),
    )


class Pengguna(Base):
    """Akun operator BPBD atau petugas posko (PIC)."""

    __tablename__ = "pengguna"
    __table_args__ = (
        CheckConstraint("peran IN ('bpbd', 'pic')", name="ck_pengguna_peran"),
        CheckConstraint(
            "(peran != 'pic') OR (posko_id IS NOT NULL)",
            name="ck_pengguna_pic_wajib_posko",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    peran: Mapped[str] = mapped_column(String(20), nullable=False)
    posko_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("posko.id", ondelete="SET NULL"), nullable=True
    )


class AuditPosko(Base):
    """Log audit perubahan kondisi atau data posko."""

    __tablename__ = "audit_posko"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    posko_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("posko.id", ondelete="CASCADE"), nullable=False, index=True
    )
    pengguna_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("pengguna.id", ondelete="RESTRICT"), nullable=False
    )
    waktu: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(UTC),
    )
    nilai_lama: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False)
    nilai_baru: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False)

    posko: Mapped[Posko] = relationship(back_populates="audit_logs")
