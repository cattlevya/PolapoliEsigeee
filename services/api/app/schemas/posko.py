"""Skema permintaan dan respons untuk posko evakuasi dan GeoJSON."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator

StatusLogistikLiteral = Literal["Aman", "Menipis", "Kritis"]
StatusPoskoLiteral = Literal["Berisiko", "Penuh", "Waspada", "Aman"]


class PoskoCreate(BaseModel):
    """Payload pembuatan posko baru oleh BPBD."""

    nama_posko: str = Field(min_length=3, max_length=150)
    wilayah: str = Field(min_length=2, max_length=100)
    latitude: float = Field(ge=-11.0, le=6.0, description="Lintang wilayah Indonesia")
    longitude: float = Field(ge=95.0, le=141.0, description="Bujur wilayah Indonesia")
    kapasitas_total: int = Field(gt=0, le=100000)
    jumlah_pengungsi: int = Field(default=0, ge=0, le=100000)
    status_logistik: StatusLogistikLiteral = "Aman"
    fasilitas_medis: bool = False
    kontak_pic: str = Field(min_length=3, max_length=50)
    catatan: str | None = Field(default=None, max_length=1000)
    is_demo: bool = False

    @model_validator(mode="after")
    def validate_pengungsi(self) -> PoskoCreate:
        if self.jumlah_pengungsi > self.kapasitas_total:
            raise ValueError("Jumlah pengungsi tidak boleh melebihi kapasitas total.")
        return self


class PoskoUpdate(BaseModel):
    """Payload pembaruan penuh data posko oleh BPBD."""

    nama_posko: str = Field(min_length=3, max_length=150)
    wilayah: str = Field(min_length=2, max_length=100)
    latitude: float = Field(ge=-11.0, le=6.0)
    longitude: float = Field(ge=95.0, le=141.0)
    kapasitas_total: int = Field(gt=0, le=100000)
    jumlah_pengungsi: int = Field(ge=0, le=100000)
    status_logistik: StatusLogistikLiteral
    fasilitas_medis: bool
    kontak_pic: str = Field(min_length=3, max_length=50)
    catatan: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def validate_pengungsi(self) -> PoskoUpdate:
        if self.jumlah_pengungsi > self.kapasitas_total:
            raise ValueError("Jumlah pengungsi tidak boleh melebihi kapasitas total.")
        return self


class PoskoKondisiPatch(BaseModel):
    """Payload pembaruan kondisi lapangan oleh PIC atau BPBD."""

    jumlah_pengungsi: int = Field(ge=0, le=100000)
    status_logistik: StatusLogistikLiteral
    fasilitas_medis: bool
    catatan: str | None = Field(default=None, max_length=1000)


class AuditPoskoResponse(BaseModel):
    """Entri riwayat audit perubahan posko."""

    id: int
    posko_id: int
    pengguna_id: int
    email_pengguna: str | None = None
    waktu: datetime
    nilai_lama: dict[str, Any]
    nilai_baru: dict[str, Any]


class PoskoProperties(BaseModel):
    """Properti posko terhitung di dalam GeoJSON maupun detail."""

    id: int
    nama_posko: str
    wilayah: str
    latitude: float
    longitude: float
    kapasitas_total: int
    jumlah_pengungsi: int
    sisa_kapasitas: int
    persentase_keterisian: float
    status_logistik: StatusLogistikLiteral
    fasilitas_medis: bool
    kontak_pic: str
    catatan: str | None
    diperbarui_pada: datetime
    is_demo: bool
    jarak_kawah_km: float
    status_tampil: StatusPoskoLiteral


class PoskoGeoJsonFeature(BaseModel):
    """Satu Feature GeoJSON RFC 7946 untuk titik posko."""

    type: Literal["Feature"] = "Feature"
    geometry: dict[str, Any]
    properties: PoskoProperties


class PoskoFeatureCollection(BaseModel):
    """FeatureCollection GeoJSON daftar posko."""

    type: Literal["FeatureCollection"] = "FeatureCollection"
    radius_aman_km: float
    jumlah_total: int
    features: list[PoskoGeoJsonFeature]


class PoskoDetailResponse(BaseModel):
    """Respons detail posko beserta riwayat audit."""

    posko: PoskoProperties
    riwayat_audit: list[AuditPoskoResponse]
