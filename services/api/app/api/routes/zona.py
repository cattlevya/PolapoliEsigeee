"""Endpoint GeoJSON zona KRB Anak Krakatau dan zona waspada kualitas udara 50 km."""

from __future__ import annotations

from functools import lru_cache

from fastapi import APIRouter

from app.services.geo import CRATER_LAT, CRATER_LON, buffer_geodesik

router = APIRouter(prefix="/api", tags=["Zona Spasial"])


@lru_cache(maxsize=1)
def _build_zona_geojson() -> dict[str, object]:
    features: list[dict[str, object]] = [
        {
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [CRATER_LON, CRATER_LAT],
            },
            "properties": {
                "kode": "kawah",
                "tipe": "titik_kawah",
                "nama": "Kawah Gunung Anak Krakatau",
                "radius_km": 0,
                "warna": "#111111",
                "tindakan": "Pusat aktivitas vulkanik Anak Krakatau.",
            },
        },
        {
            "type": "Feature",
            "geometry": buffer_geodesik(CRATER_LAT, CRATER_LON, 50.0, num_points=72),
            "properties": {
                "kode": "zona_udara_50km",
                "tipe": "zona_udara",
                "nama": "Zona Waspada Kualitas Udara (50 km)",
                "radius_km": 50,
                "warna": "#111111",
                "tindakan": "Pantau arah angin serta kadar PM2.5 dan SO2 secara berkala.",
            },
        },
        {
            "type": "Feature",
            "geometry": buffer_geodesik(CRATER_LAT, CRATER_LON, 20.0, num_points=72),
            "properties": {
                "kode": "krb_1",
                "tipe": "krb",
                "nama": "KRB I — Waspada Vulkanik (20 km)",
                "radius_km": 20,
                "warna": "#F2A93B",
                "tindakan": "Posko di dalam radius ini berstatus Berisiko; siapkan evakuasi.",
            },
        },
        {
            "type": "Feature",
            "geometry": buffer_geodesik(CRATER_LAT, CRATER_LON, 10.0, num_points=72),
            "properties": {
                "kode": "krb_2",
                "tipe": "krb",
                "nama": "KRB II — Rawan Sedang (10 km)",
                "radius_km": 10,
                "warna": "#FF7E00",
                "tindakan": (
                    "Berpotensi terdampak awan panas, lontaran batu pijar, dan hujan abu lebat."
                ),
            },
        },
        {
            "type": "Feature",
            "geometry": buffer_geodesik(CRATER_LAT, CRATER_LON, 5.0, num_points=72),
            "properties": {
                "kode": "krb_3",
                "tipe": "krb",
                "nama": "KRB III — Bahaya Mutlak (5 km)",
                "radius_km": 5,
                "warna": "#E5484D",
                "tindakan": "Area terlarang bagi masyarakat dan aktivitas wisata.",
            },
        },
    ]

    return {
        "type": "FeatureCollection",
        "pusat_kawah": {"latitude": CRATER_LAT, "longitude": CRATER_LON},
        "features": features,
    }


@router.get(
    "/zona",
    summary="GeoJSON zona KRB 5/10/20 km dan zona waspada udara 50 km",
)
def get_zona_risiko() -> dict[str, object]:
    """Kembalikan GeoJSON poligon geodesik WGS84 untuk KRB III/II/I dan cincin udara 50 km."""
    return _build_zona_geojson()
