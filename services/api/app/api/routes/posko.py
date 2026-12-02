"""Endpoint manajemen dan pemantauan posko evakuasi (GeoJSON + RBAC + Audit)."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.core.database import get_db
from app.core.errors import AppError
from app.models.entities import AuditPosko, Pengguna, Posko, point_wkt
from app.schemas.posko import (
    AuditPoskoResponse,
    PoskoCreate,
    PoskoDetailResponse,
    PoskoFeatureCollection,
    PoskoGeoJsonFeature,
    PoskoKondisiPatch,
    PoskoProperties,
    PoskoUpdate,
)
from app.services.geo import DEFAULT_RADIUS_AMAN_KM, jarak_ke_kawah_km, klasifikasi_status
from app.services.ingest import ensure_utc

router = APIRouter(prefix="/api/posko", tags=["Posko"])


def _build_properties(posko: Posko, radius_aman_km: float) -> PoskoProperties:
    jarak = round(jarak_ke_kawah_km(posko.latitude, posko.longitude), 2)
    sisa = posko.kapasitas_total - posko.jumlah_pengungsi
    persen = round((posko.jumlah_pengungsi / posko.kapasitas_total) * 100.0, 1)
    status_tampil = klasifikasi_status(
        jarak_kawah=jarak,
        kapasitas_total=posko.kapasitas_total,
        jumlah_pengungsi=posko.jumlah_pengungsi,
        status_logistik=posko.status_logistik,
        radius_aman_km=radius_aman_km,
    )
    return PoskoProperties(
        id=posko.id,
        nama_posko=posko.nama_posko,
        wilayah=posko.wilayah,
        latitude=posko.latitude,
        longitude=posko.longitude,
        kapasitas_total=posko.kapasitas_total,
        jumlah_pengungsi=posko.jumlah_pengungsi,
        sisa_kapasitas=sisa,
        persentase_keterisian=persen,
        status_logistik=posko.status_logistik,  # type: ignore[arg-type]
        fasilitas_medis=posko.fasilitas_medis,
        kontak_pic=posko.kontak_pic,
        catatan=posko.catatan,
        diperbarui_pada=ensure_utc(posko.diperbarui_pada),
        is_demo=posko.is_demo,
        jarak_kawah_km=jarak,
        status_tampil=status_tampil,
    )


def _snapshot_posko(posko: Posko) -> dict[str, object]:
    return {
        "nama_posko": posko.nama_posko,
        "wilayah": posko.wilayah,
        "latitude": posko.latitude,
        "longitude": posko.longitude,
        "kapasitas_total": posko.kapasitas_total,
        "jumlah_pengungsi": posko.jumlah_pengungsi,
        "status_logistik": posko.status_logistik,
        "fasilitas_medis": posko.fasilitas_medis,
        "kontak_pic": posko.kontak_pic,
        "catatan": posko.catatan,
    }


@router.get(
    "/all",
    response_model=PoskoFeatureCollection,
    summary="Daftar seluruh posko sebagai GeoJSON RFC 7946",
)
def get_all_posko(
    radius_aman: float = Query(DEFAULT_RADIUS_AMAN_KM, ge=1.0, le=100.0),
    wilayah: str | None = Query(None, description="Filter substring nama wilayah"),
    status_filter: str | None = Query(
        None, alias="status", description="Filter status: Aman, Waspada, Penuh, Berisiko"
    ),
    hanya_tersedia: bool = Query(False, description="Hanya tampilkan posko dengan sisa > 0"),
    ada_faskes: bool = Query(False, description="Hanya tampilkan posko berfasilitas medis"),
    db: Session = Depends(get_db),
) -> PoskoFeatureCollection:
    """Ambil daftar posko terhitung jarak Haversine & status prioritas dalam format GeoJSON."""
    rows = list(db.scalars(select(Posko)))
    features: list[PoskoGeoJsonFeature] = []
    wilayah_norm = wilayah.strip().lower() if wilayah else None
    status_norm = status_filter.strip() if status_filter else None

    for row in rows:
        props = _build_properties(row, radius_aman)
        if wilayah_norm and wilayah_norm not in props.wilayah.lower():
            continue
        if status_norm and props.status_tampil != status_norm:
            continue
        if hanya_tersedia and props.sisa_kapasitas <= 0:
            continue
        if ada_faskes and not props.fasilitas_medis:
            continue

        features.append(
            PoskoGeoJsonFeature(
                geometry={
                    "type": "Point",
                    "coordinates": [props.longitude, props.latitude],
                },
                properties=props,
            )
        )

    features.sort(key=lambda feat: feat.properties.jarak_kawah_km)
    return PoskoFeatureCollection(
        radius_aman_km=radius_aman,
        jumlah_total=len(features),
        features=features,
    )


@router.get(
    "/{posko_id}",
    response_model=PoskoDetailResponse,
    summary="Detail satu posko beserta riwayat audit",
)
def get_posko_detail(
    posko_id: int,
    radius_aman: float = Query(DEFAULT_RADIUS_AMAN_KM, ge=1.0, le=100.0),
    db: Session = Depends(get_db),
) -> PoskoDetailResponse:
    """Ambil detail satu posko dan 20 catatan audit perubahan terakhir."""
    posko = db.get(Posko, posko_id)
    if posko is None:
        raise AppError(
            "DATA_TIDAK_DITEMUKAN",
            f"Posko dengan ID {posko_id} tidak ditemukan.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    audit_rows = db.execute(
        select(AuditPosko, Pengguna.email)
        .join(Pengguna, AuditPosko.pengguna_id == Pengguna.id)
        .where(AuditPosko.posko_id == posko_id)
        .order_by(desc(AuditPosko.waktu))
        .limit(20)
    ).all()

    riwayat = [
        AuditPoskoResponse(
            id=audit.id,
            posko_id=audit.posko_id,
            pengguna_id=audit.pengguna_id,
            email_pengguna=email,
            waktu=ensure_utc(audit.waktu),
            nilai_lama=audit.nilai_lama,
            nilai_baru=audit.nilai_baru,
        )
        for audit, email in audit_rows
    ]

    return PoskoDetailResponse(
        posko=_build_properties(posko, radius_aman),
        riwayat_audit=riwayat,
    )


@router.post(
    "",
    response_model=PoskoProperties,
    status_code=status.HTTP_201_CREATED,
    summary="Tambah posko baru (khusus BPBD)",
)
def create_posko(
    payload: PoskoCreate,
    user: Pengguna = Depends(require_role("bpbd")),
    db: Session = Depends(get_db),
) -> PoskoProperties:
    """Buat posko evakuasi baru sekaligus mencatat audit awal."""
    now = datetime.now(UTC)
    posko = Posko(
        nama_posko=payload.nama_posko.strip(),
        wilayah=payload.wilayah.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        geom=point_wkt(payload.latitude, payload.longitude),
        kapasitas_total=payload.kapasitas_total,
        jumlah_pengungsi=payload.jumlah_pengungsi,
        status_logistik=payload.status_logistik,
        fasilitas_medis=payload.fasilitas_medis,
        kontak_pic=payload.kontak_pic.strip(),
        catatan=payload.catatan.strip() if payload.catatan else None,
        diperbarui_pada=now,
        is_demo=payload.is_demo,
    )
    db.add(posko)
    db.flush()

    db.add(
        AuditPosko(
            posko_id=posko.id,
            pengguna_id=user.id,
            waktu=now,
            nilai_lama={},
            nilai_baru=_snapshot_posko(posko),
        )
    )
    db.commit()
    db.refresh(posko)
    return _build_properties(posko, DEFAULT_RADIUS_AMAN_KM)


@router.put(
    "/{posko_id}",
    response_model=PoskoProperties,
    summary="Perbarui seluruh atribut posko (khusus BPBD)",
)
def update_posko(
    posko_id: int,
    payload: PoskoUpdate,
    user: Pengguna = Depends(require_role("bpbd")),
    db: Session = Depends(get_db),
) -> PoskoProperties:
    """Perbarui data induk posko oleh BPBD beserta catatan audit."""
    posko = db.get(Posko, posko_id)
    if posko is None:
        raise AppError(
            "DATA_TIDAK_DITEMUKAN",
            f"Posko dengan ID {posko_id} tidak ditemukan.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    nilai_lama = _snapshot_posko(posko)
    now = datetime.now(UTC)
    posko.nama_posko = payload.nama_posko.strip()
    posko.wilayah = payload.wilayah.strip()
    posko.latitude = payload.latitude
    posko.longitude = payload.longitude
    posko.geom = point_wkt(payload.latitude, payload.longitude)
    posko.kapasitas_total = payload.kapasitas_total
    posko.jumlah_pengungsi = payload.jumlah_pengungsi
    posko.status_logistik = payload.status_logistik
    posko.fasilitas_medis = payload.fasilitas_medis
    posko.kontak_pic = payload.kontak_pic.strip()
    posko.catatan = payload.catatan.strip() if payload.catatan else None
    posko.diperbarui_pada = now

    db.add(
        AuditPosko(
            posko_id=posko.id,
            pengguna_id=user.id,
            waktu=now,
            nilai_lama=nilai_lama,
            nilai_baru=_snapshot_posko(posko),
        )
    )
    db.commit()
    db.refresh(posko)
    return _build_properties(posko, DEFAULT_RADIUS_AMAN_KM)


@router.delete(
    "/{posko_id}",
    summary="Hapus posko (khusus BPBD)",
)
def delete_posko(
    posko_id: int,
    _user: Pengguna = Depends(require_role("bpbd")),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    """Hapus posko dari basis data."""
    posko = db.get(Posko, posko_id)
    if posko is None:
        raise AppError(
            "DATA_TIDAK_DITEMUKAN",
            f"Posko dengan ID {posko_id} tidak ditemukan.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    db.delete(posko)
    db.commit()
    return {"id": posko_id, "pesan": "Posko berhasil dihapus."}


@router.patch(
    "/{posko_id}/kondisi",
    response_model=PoskoProperties,
    summary="Perbarui kondisi lapangan posko (PIC posko miliknya atau BPBD)",
)
def patch_posko_kondisi(
    posko_id: int,
    payload: PoskoKondisiPatch,
    user: Pengguna = Depends(require_role("pic", "bpbd")),
    db: Session = Depends(get_db),
) -> PoskoProperties:
    """Perbarui pengungsi, logistik, faskes, dan catatan dalam satu transaksi atomik."""
    if user.peran == "pic" and user.posko_id != posko_id:
        raise AppError(
            "AKSES_DITOLAK",
            "Petugas PIC hanya diizinkan memperbarui posko yang ditugaskan kepadanya.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    posko = db.get(Posko, posko_id)
    if posko is None:
        raise AppError(
            "DATA_TIDAK_DITEMUKAN",
            f"Posko dengan ID {posko_id} tidak ditemukan.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    if payload.jumlah_pengungsi > posko.kapasitas_total:
        raise AppError(
            "KAPASITAS_TERLAMPAUI",
            (
                f"Jumlah pengungsi ({payload.jumlah_pengungsi}) melebihi "
                f"kapasitas total posko ({posko.kapasitas_total})."
            ),
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        )

    nilai_lama = {
        "jumlah_pengungsi": posko.jumlah_pengungsi,
        "status_logistik": posko.status_logistik,
        "fasilitas_medis": posko.fasilitas_medis,
        "catatan": posko.catatan,
    }
    now = datetime.now(UTC)
    posko.jumlah_pengungsi = payload.jumlah_pengungsi
    posko.status_logistik = payload.status_logistik
    posko.fasilitas_medis = payload.fasilitas_medis
    posko.catatan = payload.catatan.strip() if payload.catatan else None
    posko.diperbarui_pada = now

    nilai_baru = {
        "jumlah_pengungsi": posko.jumlah_pengungsi,
        "status_logistik": posko.status_logistik,
        "fasilitas_medis": posko.fasilitas_medis,
        "catatan": posko.catatan,
    }

    db.add(
        AuditPosko(
            posko_id=posko.id,
            pengguna_id=user.id,
            waktu=now,
            nilai_lama=nilai_lama,
            nilai_baru=nilai_baru,
        )
    )
    db.commit()
    db.refresh(posko)
    return _build_properties(posko, DEFAULT_RADIUS_AMAN_KM)
