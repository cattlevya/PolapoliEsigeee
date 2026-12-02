"""Skrip seed posko contoh berbasis koordinat fasilitas/lokasi nyata dari OpenStreetMap.

Menarik koordinat asli dari OpenStreetMap Nominatim API (bukan koordinat karangan),
menyimpan berkas verifikasi ke data/raw/posko_osm_verified.json, dan memasukkan
data ke tabel posko dengan is_demo=True, jumlah_pengungsi=0, dan tanpa nomor
telepon pribadi palsu.
"""

from __future__ import annotations

import json
import sys
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

ROOT_DIR = Path(__file__).resolve().parents[3]
API_DIR = Path(__file__).resolve().parents[1]
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from sqlalchemy import select  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.models.entities import Posko, point_wkt  # noqa: E402
from app.services.geo import jarak_ke_kawah_km  # noqa: E402

OSM_CACHE_PATH = ROOT_DIR / "data" / "raw" / "posko_osm_verified.json"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "KrakatauSentinel/1.0 (Unsoed-Informatika-Research)"


@dataclass(frozen=True)
class KandidatLokasi:
    nama_posko: str
    wilayah: str
    queries: tuple[str, ...]
    kapasitas_total: int
    fasilitas_medis: bool


KANDIDAT_OSM: list[KandidatLokasi] = [
    KandidatLokasi(
        nama_posko="Posko Contoh — Pulau Sebesi (Desa Tejang)",
        wilayah="Rajabasa, Lampung Selatan",
        queries=("Pulau Sebesi, Lampung Selatan, Indonesia", "Sebesi, Lampung, Indonesia"),
        kapasitas_total=120,
        fasilitas_medis=True,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Puskesmas Labuan",
        wilayah="Labuan, Pandeglang",
        queries=("Puskesmas Labuan, Pandeglang, Indonesia", "Labuan, Pandeglang, Indonesia"),
        kapasitas_total=180,
        fasilitas_medis=True,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — SMA Negeri 1 Kalianda",
        wilayah="Kalianda, Lampung Selatan",
        queries=("SMA Negeri 1 Kalianda, Indonesia", "Kalianda, Lampung Selatan, Indonesia"),
        kapasitas_total=300,
        fasilitas_medis=True,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Puskesmas Rajabasa",
        wilayah="Rajabasa, Lampung Selatan",
        queries=("Rajabasa, Lampung Selatan, Lampung, Indonesia",),
        kapasitas_total=160,
        fasilitas_medis=True,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Kawasan Carita",
        wilayah="Carita, Pandeglang",
        queries=("Carita, Pandeglang, Banten, Indonesia",),
        kapasitas_total=220,
        fasilitas_medis=True,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Kawasan Cinangka",
        wilayah="Cinangka, Serang",
        queries=("Cinangka, Serang, Banten, Indonesia",),
        kapasitas_total=200,
        fasilitas_medis=False,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Kawasan Anyer",
        wilayah="Anyer, Serang",
        queries=("Anyar, Serang, Banten, Indonesia", "Anyer, Serang, Banten, Indonesia"),
        kapasitas_total=250,
        fasilitas_medis=True,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Kawasan Ketapang",
        wilayah="Ketapang, Lampung Selatan",
        queries=("Ketapang, Lampung Selatan, Lampung, Indonesia",),
        kapasitas_total=180,
        fasilitas_medis=False,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Pelabuhan Bakauheni",
        wilayah="Bakauheni, Lampung Selatan",
        queries=("Bakauheni, Lampung Selatan, Indonesia",),
        kapasitas_total=350,
        fasilitas_medis=True,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Kawasan Panimbang",
        wilayah="Panimbang, Pandeglang",
        queries=("Panimbang, Pandeglang, Banten, Indonesia",),
        kapasitas_total=240,
        fasilitas_medis=True,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Kawasan Sumur",
        wilayah="Sumur, Pandeglang",
        queries=("Sumur, Pandeglang, Banten, Indonesia",),
        kapasitas_total=150,
        fasilitas_medis=False,
    ),
    KandidatLokasi(
        nama_posko="Posko Contoh — Kawasan Sidomulyo",
        wilayah="Sidomulyo, Lampung Selatan",
        queries=("Sidomulyo, Lampung Selatan, Lampung, Indonesia",),
        kapasitas_total=280,
        fasilitas_medis=True,
    ),
]


def fetch_osm_locations() -> list[dict[str, Any]]:
    """Ambil koordinat nyata dari Nominatim API atau muat ulang dari cache JSON."""
    if OSM_CACHE_PATH.exists():
        cached = json.loads(OSM_CACHE_PATH.read_text(encoding="utf-8"))
        if isinstance(cached, list) and len(cached) >= 12:
            return cached

    results: list[dict[str, Any]] = []
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    with httpx.Client(headers=headers, timeout=15.0) as client:
        for kandidat in KANDIDAT_OSM:
            found: dict[str, Any] | None = None
            for query in kandidat.queries:
                resp = client.get(
                    NOMINATIM_URL,
                    params={"q": query, "format": "json", "limit": 1},
                )
                resp.raise_for_status()
                items = resp.json()
                if items:
                    found = items[0]
                    break
                time.sleep(1.1)

            if found is None:
                msg = (
                    "Gagal menemukan koordinat nyata di OpenStreetMap untuk "
                    f"'{kandidat.nama_posko}'."
                )
                raise RuntimeError(msg)

            lat = float(found["lat"])
            lon = float(found["lon"])
            jarak_km = round(jarak_ke_kawah_km(lat, lon), 2)
            results.append(
                {
                    "nama_posko": kandidat.nama_posko,
                    "wilayah": kandidat.wilayah,
                    "latitude": lat,
                    "longitude": lon,
                    "jarak_kawah_km": jarak_km,
                    "kapasitas_total": kandidat.kapasitas_total,
                    "fasilitas_medis": kandidat.fasilitas_medis,
                    "osm_type": found.get("osm_type"),
                    "osm_id": found.get("osm_id"),
                    "osm_display_name": found.get("display_name"),
                }
            )
            time.sleep(1.1)

    OSM_CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    OSM_CACHE_PATH.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    return results


def seed_database() -> int:
    """Masukkan lokasi terverifikasi OSM ke tabel posko secara idempoten."""
    lokasi_list = fetch_osm_locations()
    inserted = 0
    with SessionLocal() as db:
        existing_names = set(db.scalars(select(Posko.nama_posko)).all())
        now = datetime.now(UTC)
        for item in lokasi_list:
            if item["nama_posko"] in existing_names:
                continue
            lat = float(item["latitude"])
            lon = float(item["longitude"])
            posko = Posko(
                nama_posko=str(item["nama_posko"]),
                wilayah=str(item["wilayah"]),
                latitude=lat,
                longitude=lon,
                geom=point_wkt(lat, lon),
                kapasitas_total=int(item["kapasitas_total"]),
                jumlah_pengungsi=0,
                status_logistik="Aman",
                fasilitas_medis=bool(item["fasilitas_medis"]),
                kontak_pic="Pusdalops BPBD (menunggu data resmi)",
                catatan=(
                    f"Koordinat nyata OSM ({item['osm_type']}/{item['osm_id']}); "
                    "kapasitas & operasional menunggu data resmi BPBD."
                ),
                diperbarui_pada=now,
                is_demo=True,
            )
            db.add(posko)
            inserted += 1
        db.commit()
    return inserted


if __name__ == "__main__":
    jumlah = seed_database()
    print(f"Seed selesai: {jumlah} posko baru ditambahkan (file verifikasi: {OSM_CACHE_PATH}).")
