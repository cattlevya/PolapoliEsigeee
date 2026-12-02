# Catatan Keputusan Teknis & Sumber Data — Krakatau Sentinel

Dokumen ini mencatat versi pustaka, keputusan arsitektur, serta sumber data riil dan resmi yang digunakan dalam pembangunan **Krakatau Sentinel**.

---

## 1. Versi Runtime & Pustaka Terpilih

| Komponen | Versi | Keterangan |
|---|---|---|
| Node.js | `v22.17.0` (npm `10.9.2`) | Frontend Next.js 15 + TypeScript `strict` |
| Next.js / React | `15.x` / `19.x` | App Router, Tailwind CSS, Zod, `react-leaflet` |
| Python | `3.12.5` | Tipe hint penuh (`3.11+`), Ruff & Black |
| TensorFlow / Keras | `2.18.0` | Pelatihan & inferensi model LSTM multi-step |
| FastAPI / SQLAlchemy | `0.123.5` / `2.0.52` | Backend API, Alembic, GeoAlchemy2, PyProj |
| Database Produksi | PostgreSQL `16` + PostGIS `3.4` | Lewat `docker-compose.yml` (`postgis/postgis:16-3.4`) |
| Database Dev Lokal | SQLite (`krakatau_sentinel.db`) | Fallback ringan sesuai PRD §11 bila Docker belum menyala |

---

## 2. Keputusan Sumber Data Riil (Tanpa Data Sintetis)

### A. Data Atmosfer & Cuaca untuk Model LSTM (`data/raw/aqi_hourly.csv`)
- **Sumber:**
  1. **Open-Meteo Air Quality API** (`https://air-quality-api.open-meteo.com/v1/air-quality`) — menyediakan data reanalisis/arsip **CAMS (Copernicus Atmosphere Monitoring Service / ECMWF)** per jam: `us_aqi`, `pm2_5` (µg/m³), `pm10` (µg/m³), `sulphur_dioxide` (µg/m³), `carbon_monoxide` (µg/m³).
  2. **Open-Meteo Historical Weather API** (`https://archive-api.open-meteo.com/v1/archive`) — menyediakan data reanalisis **ERA5 (ECMWF)** per jam: `wind_speed_10m` (dikonversi langsung ke `knot` via parameter `wind_speed_unit=kn`), `temperature_2m` (°C), dan `relative_humidity_2m` (%).
- **Titik Koordinat:** Kawah Gunung Anak Krakatau (`-6.1021, 105.4230`), zona waktu `Asia/Jakarta` (WIB).
- **Rentang Data:** 3 tahun penuh (`2023-11-20` s.d. `2026-11-18`, 1.095 hari × 24 jam = **26.280 baris**), 1 deret waktu kronologis murni tanpa duplikasi maupun data sintetis.
- **Data Stasiun Darat Resmi (opsional lanjutan):** Jika tim ingin menggabungkan data observasi langsung dari stasiun permukaan Indonesia (bukan reanalisis CAMS/ERA5), sumber resminya adalah:
  - **BMKG (AWS Anyer / Stasiun Maritim Serang & Panjang):** `https://dataonline.bmkg.go.id`
  - **KLHK (ISPU / Indeks Standar Pencemar Udara):** `https://ispu.menlhk.go.id`
  - **PVMBG / MAGMA Indonesia (status vulkanik Anak Krakatau):** `https://magma.esdm.go.id`

### B. Data Posko Evakuasi (`data/raw/posko_osm_verified.json`)
- **Sumber Lokasi Nyata:** Koordinat dan nama fasilitas publik nyata (sekolah, puskesmas, balai desa, tempat ibadah, dermaga) di pesisir **Banten** (Anyer, Carita, Labuan, Cinangka) dan **Lampung Selatan** (Kalianda, Rajabasa, Ketapang, Pulau Sebesi) diambil langsung dari **OpenStreetMap Nominatim API** (`https://nominatim.openstreetmap.org/search`).
- **Keterbatasan Data Publik:** Kapasitas pengungsi aktual, jumlah pengungsi terkini, logistik lapangan, dan nomor telepon pribadi petugas (PIC) bersifat operasional internal BPBD dan tidak tersedia terbuka secara publik. Oleh karena itu:
  - Setiap posko awal ditandai **`is_demo = true`**.
  - `jumlah_pengungsi` diset `0`, `kontak_pic` diisi `"Pusdalops BPBD (menunggu data resmi)"` (tidak mengarang nomor telepon pribadi palsu).
- **Tempat Mendapatkan Data Resmi BPBD / Pemerintah:**
  - **InaRISK BNPB (kajian risiko & fasilitas terpapar):** `https://inarisk.bnpb.go.id` dan ArcGIS REST `https://gis.bnpb.go.id/server/rest/services`
  - **InaGeoportal BIG (peta RBI, batas administrasi, fasum):** `https://tanahair.indonesia.go.id`
  - **BPBD Provinsi Banten (Pusdalops PB):** `https://bpbd.bantenprov.go.id`
  - **BPBD Kabupaten Lampung Selatan:** `https://bpbd.lampungselatankab.go.id`

---

## 3. Keputusan Teknis Arsitektur & Standar Kode

1. **Haversine Konsisten di Aplikasi:** `CRATER_LAT = -6.1021`, `CRATER_LON = 105.4230`, `EARTH_RADIUS_KM = 6371.0088` km (PRD §11) agar hasil identik pada PostgreSQL/PostGIS maupun SQLite.
2. **Buffer Geodesik:** Dihitung memakai `pyproj.Geod(ellps="WGS84")` dengan 72 titik per cincin (5 km, 10 km, 20 km untuk KRB III/II/I; 50 km untuk zona waspada udara) dalam format GeoJSON RFC 7946 (`[lon, lat]`).
3. **Bahasa & Error API:** Seluruh UI dan pesan error API memakai Bahasa Indonesia dengan format seragam `{ "kode": "...", "pesan": "..." }`.
4. **Tanpa Kredensial di Repo:** Seluruh rahasia memakai `.env`; pengguna dibuat via skrip CLI `create_user.py` dengan hashing Argon2.
