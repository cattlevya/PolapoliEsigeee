<div align="center">

<img src="apps/web/public/logo-raksaka.png" alt="Logo Raksaka" width="76" />

# Raksaka (Krakatau Sentinel)

**Radar Atmosfer, Kawasan Siaga, dan Akses Keselamatan Anak Krakatau**

Sistem terpadu **WebGIS pemetaan posko evakuasi** dan **peramalan Indeks Kualitas Udara (AQI US-EPA) *multi-step* berbasis *Long Short-Term Memory* (`H+1` s.d. `H+3`)** untuk mitigasi pasca-erupsi Gunung Anak Krakatau di kawasan Selat Sunda (pesisir Banten dan Lampung Selatan).

![Next.js](https://img.shields.io/badge/Next.js-15-111111?style=flat-square&logo=nextdotjs)
![FastAPI](https://img.shields.io/badge/FastAPI-0.123.5-0F766E?style=flat-square&logo=fastapi)
![TensorFlow](https://img.shields.io/badge/TensorFlow%2FKeras-2.18.0-B45309?style=flat-square&logo=tensorflow)
![PostGIS](https://img.shields.io/badge/PostgreSQL%2016-PostGIS%203.4-1E3A5F?style=flat-square&logo=postgresql)
![Python](https://img.shields.io/badge/Python-3.12-1E3A5F?style=flat-square&logo=python)
![Node.js](https://img.shields.io/badge/Node.js-22-111111?style=flat-square&logo=nodedotjs)

</div>

---

## Pratinjau Aplikasi

Seluruh tangkapan layar berikut diambil dari aplikasi yang berjalan langsung menggunakan artefak model terlatih `lstm_aqi_v1` dan layanan API FastAPI.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/beranda-raksaka.png">
        <img src="docs/screenshots/beranda-raksaka.png" alt="Beranda Publik Raksaka" width="100%" />
      </a>
      <br />
      <strong>Beranda Publik (<code>/</code>)</strong> — Ringkasan AQI wilayah Selat Sunda, prakiraan <code>H+1</code> s.d. <code>H+3</code>, status batas zona aman, dan daftar posko aman terdekat.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/peta-webgis.png">
        <img src="docs/screenshots/peta-webgis.png" alt="Peta Evakuasi WebGIS" width="100%" />
      </a>
      <br />
      <strong>Peta Evakuasi WebGIS (<code>/peta</code>)</strong> — Peta interaktif Leaflet dengan cincin KRB 5/10/20 km, zona waspada udara 50 km, filter radius aman, dan ekspor GeoJSON RFC 7946.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/kualitas-udara.png">
        <img src="docs/screenshots/kualitas-udara.png" alt="Pemantauan Kualitas Udara" width="100%" />
      </a>
      <br />
      <strong>Kualitas Udara &amp; Prakiraan 3 Jam (<code>/kualitas-udara</code>)</strong> — Grafik tren AQI aktual vs perkiraan LSTM, saran kesehatan US-EPA, serta rincian <code>PM2.5</code>, <code>PM10</code>, <code>SO₂</code>, <code>CO</code>, angin, suhu, dan kelembapan.
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/dasbor-model-bpbd.png">
        <img src="docs/screenshots/dasbor-model-bpbd.png" alt="Dasbor Performa Model BPBD" width="100%" />
      </a>
      <br />
      <strong>Dasbor Evaluasi Model BPBD (<code>/bpbd/model</code>)</strong> — Transparansi metrik <code>RMSE</code>, <code>MAE</code>, <code>R²</code>, dan <code>MAPE</code> per horizon (<code>H+1..H+3</code>), uji lonjakan <em>Top 5%</em>, serta latensi CPU.
    </td>
  </tr>
</table>

---

## Tiga Tampilan & Hak Akses (RBAC)

| Peran / Tampilan | Rute | Autentikasi | Perangkat Utama | Ringkasan Kemampuan |
|---|---|---|---|---|
| **Publik** (Warga, Relawan, Instansi Kesehatan) | `/`, `/peta`, `/kualitas-udara`, `/zona` | Tanpa login | *Mobile-first*, responsif desktop | Menemukan posko aman terdekat yang masih tersedia, melihat jarak Haversine ke kawah (`-6,1021; 105,4230`), mengecek AQI wilayah (`H+1..H+3`), info zona KRB, dan tautan rute/kontak PIC. |
| **Operator BPBD** (`bpbd`) | `/bpbd`, `/bpbd/prakiraan`, `/bpbd/posko`, `/bpbd/model` | JWT (`bpbd`) | Desktop (`1440 px`) | *Command center* peta operasional, slider radius aman dinamis (`1–100 km`, default `20 km`), CRUD data induk posko, penarikan *ingest* manual, audit metrik LSTM, dan panel peringatan 3 tingkat. |
| **Petugas Posko / PIC** (`pic`) | `/pic`, `/pic/perbarui`, `/pic/riwayat` | JWT (`pic`, terikat 1 `posko_id`) | Mobile (`390 px`, toleran sinyal lemah) | Pembaruan cepat jumlah pengungsi, status logistik (`Aman/Menipis/Kritis`), fasilitas medis, catatan lapangan (`sisa_kapasitas` terhitung otomatis), antrean *offline* IndexedDB, dan riwayat audit. |

### Aturan Status Posko & Zonasi Spasial
- **Urutan prioritas status posko:** `Berisiko` (`jarak_kawah_km <= radius_aman`) > `Penuh` (`sisa_kapasitas = 0`) > `Waspada` (keterisian `>= 85%` atau logistik `Menipis/Kritis`) > `Aman`.
- **Buffer geodesik WGS84 (72 titik):** KRB III `5 km` (bahaya mutlak), KRB II `10 km`, KRB I `20 km`, ditambah cincin terpisah **Zona Waspada Kualitas Udara `50 km`**.

---

## Arsitektur Sistem

<p align="center">
  <a href="docs/screenshots/arsitektur-sistem.png">
    <img src="docs/screenshots/arsitektur-sistem.png" alt="Arsitektur Sistem WebGIS Raksaka" width="92%" />
  </a>
</p>

| Lapisan | Teknologi | Tanggung Jawab |
|---|---|---|
| **Presentasi** | Next.js 15 (App Router), React 19, TypeScript (`strict`), Tailwind CSS, Leaflet JS, Zod | Antarmuka 3 peran (Publik, BPBD, PIC), peta interaktif multi-*basemap*, grafik tren AQI, antrean *offline* IndexedDB |
| **Backend & AI** | FastAPI `0.123.5`, Uvicorn, SQLAlchemy `2.0.52`, GeoAlchemy2, PyProj, APScheduler, TensorFlow/Keras `2.18.0` | Endpoint RESTful & GeoJSON RFC 7946, autentikasi Argon2 + JWT HS256, jarak Haversine, penjadwal *ingest* Open-Meteo per jam, inferensi LSTM *real-time* |
| **Basis Data & ML** | PostgreSQL 16 + PostGIS 3.4 (produksi) / SQLite (dev lokal), Open-Meteo CAMS + ERA5 | Penyimpanan `posko`, `telemetri_atmosfer`, `prediksi_aqi`, `pengguna`, dan `audit_posko`, serta artefak `model.keras`, `scaler_*.pkl`, `metrics.json` |

---

## Performa Model LSTM (`lstm_aqi_v1`)

Model dilatih menggunakan `26.280` baris pengamatan per jam (`20 November 2023` s.d. `18 November 2026`, `0` nilai kosong) dari **Open-Meteo Air Quality (`CAMS/ECMWF`)** dan **Historical Weather (`ERA5/ECMWF`)** pada koordinat Selat Sunda (`-6,1021° LS; 105,4230° BT`) dengan pembagian kronologis `70:15:15` tanpa *data leakage*.

- **Arsitektur & Pelatihan:** `Input(24, 8)` -> `LSTM(64)` -> `Dropout(0.20)` -> `Dense(32, ReLU)` -> `Dense(3, linear)`, *Huber Loss* ($\delta = 1{,}0$), *Adam* ($\alpha = 0{,}001$), *Early Stopping* konvergen pada epoch ke-`16` (`best_val_loss = 0,000167`).
- **Latensi Inferensi CPU:** Rata-rata **`60,85 ms`** dan persentil P95 **`98,53 ms`** (diukur dari `200` eksekusi sampel tunggal pada CPU tanpa GPU).

| Horizon / Subkelompok Uji (`n = 3.916`) | Model | RMSE | MAE | R² | MAPE (%) |
|---|---|---:|---:|---:|---:|
| **H+1** (1 jam) | LSTM (`lstm_aqi_v1`) | **3,3018** | **2,2663** | **0,9787** | 2,5833% |
| **H+1** (1 jam) | *Persistence Baseline* | 5,2456 | 2,3138 | 0,9463 | 2,2483% |
| **H+2** (2 jam) | LSTM (`lstm_aqi_v1`) | **5,3736** | **2,9230** | **0,9437** | **3,1369%** |
| **H+2** (2 jam) | *Persistence Baseline* | 9,8407 | 4,5123 | 0,8112 | 4,3991% |
| **H+3** (3 jam) | LSTM (`lstm_aqi_v1`) | **7,5554** | **4,1341** | **0,8888** | **4,4073%** |
| **H+3** (3 jam) | *Persistence Baseline* | 13,7318 | 6,5386 | 0,6327 | 6,4126% |
| **Rata-rata (H+1..H+3)** | LSTM (`lstm_aqi_v1`) | **5,4103** | **3,1078** | **0,9371** | **3,3758%** |
| **Rata-rata (H+1..H+3)** | *Persistence Baseline* | 9,6060 | 4,4549 | 0,7967 | 4,3533% |
| **AQI Tinggi (`>= 100`, `n = 595`, `H+1`)** | LSTM (`lstm_aqi_v1`) | **5,8856** | **4,5563** | **0,9227** | **3,7660%** |
| **Lonjakan Top 5% (`delta >= 14,0`, `n = 214`)** | LSTM (`lstm_aqi_v1`) | **8,5049** | **7,1837** | **0,8491** | **6,5644%** |
| **Lonjakan Top 5% (`delta >= 14,0`, `n = 214`)** | *Persistence Baseline* | 18,9867 | 18,5607 | 0,2479 | 16,2488% |

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="ml/artifacts/loss_curve.png">
        <img src="ml/artifacts/loss_curve.png" alt="Kurva Pelatihan LSTM Huber Loss" width="100%" />
      </a>
      <br />
      <strong>Kurva Konvergensi Pelatihan</strong> (<em>Huber Loss</em> pelatihan vs validasi, terbaik di epoch 16).
    </td>
    <td width="50%" valign="top">
      <a href="ml/artifacts/eval_actual_vs_pred.png">
        <img src="ml/artifacts/eval_actual_vs_pred.png" alt="Perbandingan Nilai AQI Aktual vs Prediksi LSTM" width="100%" />
      </a>
      <br />
      <strong>Aktual vs Prediksi Test Set</strong> (pelacakan puncak lonjakan AQI pada <code>H+1</code> dan <code>H+3</code>).
    </td>
  </tr>
</table>

---

## Ringkasan Endpoint REST API

Seluruh error API menggunakan skema seragam `{ "kode": "...", "pesan": "..." }` dalam Bahasa Indonesia.

| Metode | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `POST` | `/api/auth/login` | Publik (*rate-limited*) | Autentikasi email + kata sandi (Argon2) dan pengembalian token JWT |
| `GET` | `/api/auth/me` | Login | Profil akun aktif, peran (`bpbd`/`pic`), dan `posko_id` |
| `GET` | `/api/posko/all?radius_aman=20` | Publik | GeoJSON RFC 7946 seluruh posko + `jarak_kawah_km` dan `status_tampil` |
| `GET` | `/api/posko/{posko_id}` | Publik | Detail satu posko beserta 20 entri `audit_posko` terakhir |
| `POST` / `PUT` / `DELETE` | `/api/posko[/{posko_id}]` | `bpbd` | Tambah, ubah penuh, atau hapus data posko |
| `PATCH` | `/api/posko/{posko_id}/kondisi` | `pic` (miliknya), `bpbd` | Pembaruan cepat pengungsi, logistik, faskes medis, dan catatan |
| `GET` | `/api/zona` | Publik | GeoJSON titik kawah + cincin geodesik KRB `5/10/20 km` & udara `50 km` |
| `GET` | `/api/aqi/current` | Publik | Kondisi udara terkini, 7 parameter meteorologi/polutan, dan penanda `data_usang` (`> 120` menit) |
| `GET` | `/api/aqi/forecast` | Publik | Prakiraan multi-step `H+1..H+3` lengkap dengan arah tren dan `versi_model` |
| `GET` | `/api/aqi/history?hours=` | Publik | Deret waktu aktual dan prediksi terselaras untuk grafik tren |
| `GET` | `/api/alerts` | Publik | Daftar peringatan turunan tingkat `darurat`, `waspada`, dan `info` |
| `POST` | `/api/ingest/refresh` | Operasional | Memicu penarikan data Open-Meteo terbaru dan inferensi ulang |
| `GET` | `/api/model/metrics` | `bpbd` | Metrik evaluasi dan konfigurasi artefak `metrics.json` & `config.json` |
| `GET` | `/api/health` | Publik | Status layanan, koneksi database, umur data, `versi_model`, dan status scheduler |

---

## Struktur Repositori

```text
krakatau-sentinel/
├─ apps/web/                 # Frontend Next.js 15 (App Router, TypeScript strict, Tailwind CSS, Leaflet)
│  ├─ public/                # Ikon & logo aplikasi (logo-raksaka.png)
│  └─ src/
│     ├─ app/                # Halaman Publik (/peta, /kualitas-udara, /zona), BPBD (/bpbd/*), PIC (/pic/*)
│     ├─ components/         # Peta KrakatauMapClient, komponen UI, grafik tren & evaluasi model
│     └─ lib/                # Klien API, autentikasi JWT, tipe data, antrean offline IndexedDB
├─ services/api/             # Backend FastAPI + SQLAlchemy / GeoAlchemy2 + Alembic
│  ├─ alembic/               # Skrip migrasi skema PostgreSQL/PostGIS & SQLite
│  ├─ app/                   # Routes REST API, model ORM, skema Pydantic, geo/inference/ingest services
│  └─ scripts/               # Utilitas CLI: create_user.py, seed_posko.py, ingest_now.py
├─ ml/                       # Pipeline data & pemodelan LSTM (fetch_dataset, preprocess, train, evaluate)
│  └─ artifacts/             # model.keras, scaler_x.pkl, scaler_y.pkl, config.json, metrics.json, grafik
├─ data/raw/                 # Dataset historis aqi_hourly.csv (26.280 baris), metadata & koordinat posko OSM
├─ docs/                     # PRD, spesifikasi UI, panduan teknis (keputusan.md), & screenshots/
├─ .github/workflows/ci.yml  # Pipeline CI (Ruff, Prettier, ESLint, TypeScript, Next.js build)
├─ docker-compose.yml        # Orkestrasi PostgreSQL 16 + PostGIS 3.4, FastAPI, dan Next.js
└─ Makefile                  # Pintasan dev, lint, seed, fetch-data, train, evaluate
```

---

## Panduan Setup & Menjalankan Secara Lokal

### Prasyarat
- **Node.js** `22+` dan npm `10+`
- **Python** `3.11` atau `3.12` (teruji pada `3.12.5`)
- **Docker & Docker Compose** (opsional, untuk PostgreSQL `16` + PostGIS `3.4`)

### 1. Salin Environment Variables

```powershell
copy .env.example .env
copy services\api\.env.example services\api\.env
copy apps\web\.env.example apps\web\.env.local
```

Ubah `JWT_SECRET` pada `.env` dan `services/api/.env` dengan string acak minimal `32` karakter sebelum digunakan di lingkungan produksi.

### 2. Backend & Inisialisasi Database

```powershell
cd services/api
pip install -r requirements.txt
alembic upgrade head
python scripts/seed_posko.py
python scripts/ingest_now.py
```

Buat akun operator **BPBD** dan petugas **PIC** melalui CLI (kata sandi diminta interaktif; tidak ada kredensial bawaan di dalam kode sumber):

```powershell
python scripts/create_user.py --email bpbd@krakatau-sentinel.local --peran bpbd
python scripts/create_user.py --email pic1@krakatau-sentinel.local --peran pic --posko-id 1
```

Jalankan server API:

```powershell
uvicorn app.main:app --reload --port 8000
```

> **Mode Pengembang (`MODEL_MODE=mock`):** Jika ingin menjalankan API tanpa memuat `model.keras`, atur `MODEL_MODE=mock` pada `services/api/.env`. API akan menandai respons dengan `is_demo: true` dan antarmuka menampilkan penanda `Data contoh`.

### 3. Frontend Next.js

> **Catatan Windows:** Jika repositori diakses lewat folder *junction* atau *symlink*, jalankan perintah `npm` / `next` dari direktori fisik langsung (`apps/web`) untuk menghindari error `ENOENT` pada `.next/routes-manifest.json`.

```powershell
cd apps/web
npm ci
npm run dev
```

Jika port `3000` sedang dipakai layanan lain, jalankan pada port alternatif (misalnya `npx next dev -p 3001`) lalu tambahkan origin tersebut ke `CORS_ORIGINS` di `services/api/.env`.

### 4. Alternatif Docker Compose (PostGIS + API + Web)

```powershell
copy .env.example .env
# Lengkapi POSTGRES_PASSWORD dan JWT_SECRET pada .env
docker compose up --build
```

Isi skema, data posko awal, dan akun admin pada container API:

```powershell
docker compose exec api alembic upgrade head
docker compose exec api python scripts/seed_posko.py
docker compose exec api python scripts/create_user.py --email bpbd@krakatau-sentinel.local --peran bpbd
```

### 5. Melatih Ulang Model ML & Pemeriksaan Kualitas

```powershell
# Re-train & evaluasi pipeline LSTM dari data riil (data/raw/aqi_hourly.csv)
python ml/fetch_dataset.py
python ml/preprocess.py
python ml/train.py
python ml/evaluate.py

# Quality gate backend, ML, dan frontend
cd services/api && python -m ruff check app scripts alembic && python -m black --check app scripts alembic
cd ml && python -m ruff check fetch_dataset.py preprocess.py train.py evaluate.py && python -m black --check fetch_dataset.py preprocess.py train.py evaluate.py
cd apps/web && npm run format:check && npm run lint && npm run typecheck && npm run build
```

---

## Tim Pengembang

Proyek ini dikembangkan di **Jurusan Informatika, Fakultas Teknik, Universitas Jenderal Soedirman (UNSOED)**:

| Nama | NIM | Peran |
|---|---|---|
| **Haydar Ali Furqon** | `H1D024025` | Koordinator Proyek, Rekayasa Data, & Pemodelan *Deep Learning* LSTM |
| **Putri Isnaini Laksita Utami** | `H1D024078` | Analis Literatur, Desain *UI/UX*, & Verifikasi Fungsional Raksaka |
| **Ali Muhammad Firdaus** | `H1D024102` | Pengembang *Backend* API, Integrasi WebGIS, & Pengujian Sistem |

---

## Dokumentasi Terkait & Sumber Data

- Spesifikasi Kebutuhan Produk: [docs/PRD-krakatau-sentinel.md](docs/PRD-krakatau-sentinel.md)
- Catatan Keputusan Teknis & Sumber Data: [docs/keputusan.md](docs/keputusan.md)
- Sumber Data Atmosfer & Cuaca: [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) (`CAMS/ECMWF`) & [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) (`ERA5/ECMWF`)
- Sumber Koordinat Posko Awal: [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/) (`is_demo: true`, menunggu sinkronisasi data kapasitas resmi BPBD Banten / Lampung Selatan)
