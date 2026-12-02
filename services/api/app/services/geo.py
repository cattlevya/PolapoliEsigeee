import math
from typing import Literal

from pyproj import Geod

EARTH_RADIUS_KM = 6371.0088
CRATER_LAT = -6.1021
CRATER_LON = 105.4230
DEFAULT_RADIUS_AMAN_KM = 20.0

StatusPosko = Literal["Berisiko", "Penuh", "Waspada", "Aman"]

_GEOD = Geod(ellps="WGS84")


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Hitung jarak permukaan bola Bumi (km) dengan R = 6371,0088 km."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)

    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return EARTH_RADIUS_KM * c


def jarak_ke_kawah_km(lat: float, lon: float) -> float:
    """Hitung jarak (km) dari koordinat ke kawah Gunung Anak Krakatau."""
    return haversine_km(lat, lon, CRATER_LAT, CRATER_LON)


def buffer_geodesik(
    pusat_lat: float,
    pusat_lon: float,
    radius_km: float,
    num_points: int = 72,
) -> dict[str, object]:
    """Buat poligon GeoJSON (RFC 7946) berupa lingkaran geodesik di atas elipsoid WGS84."""
    if radius_km <= 0:
        raise ValueError("Radius buffer harus lebih besar dari 0 km.")
    if num_points < 64:
        raise ValueError("Jumlah titik poligon minimal 64 untuk akurasi geodesik.")

    radius_m = radius_km * 1000.0
    ring: list[list[float]] = []
    for i in range(num_points):
        azimuth = (360.0 * i) / num_points
        lon, lat, _ = _GEOD.fwd(pusat_lon, pusat_lat, azimuth, radius_m)
        ring.append([round(lon, 6), round(lat, 6)])
    ring.append(ring[0])

    return {
        "type": "Polygon",
        "coordinates": [ring],
    }


def klasifikasi_status(
    jarak_kawah: float,
    kapasitas_total: int,
    jumlah_pengungsi: int,
    status_logistik: str,
    radius_aman_km: float = DEFAULT_RADIUS_AMAN_KM,
) -> StatusPosko:
    """Tentukan status posko sesuai urutan prioritas PRD §6: Berisiko > Penuh > Waspada > Aman."""
    if jarak_kawah <= radius_aman_km:
        return "Berisiko"

    sisa = kapasitas_total - jumlah_pengungsi
    if sisa <= 0:
        return "Penuh"

    rasio_keterisian = jumlah_pengungsi / kapasitas_total if kapasitas_total > 0 else 1.0
    if rasio_keterisian >= 0.85 or status_logistik in ("Menipis", "Kritis"):
        return "Waspada"

    return "Aman"


def kategori_aqi_epa(aqi: float) -> tuple[str, str]:
    """Kembalikan (nama_kategori, kode_warna) sesuai standar US-EPA dalam Bahasa Indonesia."""
    nilai = round(aqi)
    if nilai <= 50:
        return ("Baik", "aqi-baik")
    if nilai <= 100:
        return ("Sedang", "aqi-sedang")
    if nilai <= 150:
        return ("Tidak Sehat bagi Kelompok Sensitif", "aqi-sensitif")
    if nilai <= 200:
        return ("Tidak Sehat", "aqi-tidak-sehat")
    if nilai <= 300:
        return ("Sangat Tidak Sehat", "aqi-sangat-tidak-sehat")
    return ("Berbahaya", "aqi-berbahaya")


def saran_aqi_epa(aqi: float) -> str:
    """Kembalikan saran kesehatan Bahasa Indonesia untuk masyarakat sesuai kategori AQI US-EPA."""
    nilai = round(aqi)
    if nilai <= 50:
        return "Kualitas udara baik. Aktivitas luar ruang dan evakuasi dapat berjalan normal."
    if nilai <= 100:
        return (
            "Kualitas udara sedang. Kelompok sensitif (lansia, anak, penderita asma) "
            "disarankan membatasi aktivitas berat di luar ruangan."
        )
    if nilai <= 150:
        return (
            "Tidak sehat bagi kelompok sensitif. Gunakan masker medis/N95 saat di luar "
            "dan prioritaskan kelompok rentan di ruang tertutup."
        )
    if nilai <= 200:
        return (
            "Tidak sehat. Kurangi aktivitas luar ruang, gunakan masker N95, dan tutup "
            "ventilasi posko dari paparan abu/SO2."
        )
    if nilai <= 300:
        return (
            "Sangat tidak sehat. Hindari aktivitas luar ruang, wajib masker respirator, "
            "dan siapkan layanan oksigen di posko."
        )
    return (
        "Berbahaya. Evakuasi segera ke zona aman di luar jangkauan sebaran abu dan SO2; "
        "seluruh warga wajib berada di dalam ruang tertutup."
    )
