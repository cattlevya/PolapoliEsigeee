# Krakatau Sentinel

Sistem terpadu **WebGIS pemetaan posko evakuasi** dan **peramalan AQI multi-step berbasis LSTM (`H+1` sampai `H+3`)** untuk mitigasi pasca-erupsi Gunung Anak Krakatau di kawasan Selat Sunda (Banten dan Lampung Selatan).

## Tiga Tampilan & Peran Pengguna

1. **Publik (tanpa login):** Landing orientasi (`/`), Peta Interaktif KRB & Posko (`/peta`), Kualitas Udara & Prakiraan 3 Jam (`/kualitas-udara`), serta Info Zona KRB 5, 10, 20 km & Udara 50 km (`/zona`).
2. **Operator BPBD (`/bpbd`, wajib login peran `bpbd`):** Command Center peta operasional, slider radius aman dinamis, penarikan ingest Open-Meteo manual, kelola CRUD data induk posko (`/bpbd/posko`), analisis atmosfer (`/bpbd/prakiraan`), evaluasi model LSTM (`/bpbd/model`), dan panel peringatan dini.
3. **Petugas Posko / PIC (`/pic`, wajib login peran `pic`):** Ringkasan kondisi posko yang ditautkan, formulir pembaruan lapangan 1 layar dengan perhitungan sisa kapasitas otomatis dan antrean offline IndexedDB (`/pic/perbarui`), serta riwayat audit (`/pic/riwayat`).

## Struktur Proyek

```text
krakatau-sentinel/
├─ apps/web/          # Next.js 15 (App Router, TypeScript strict, Tailwind CSS, Leaflet)
├─ services/api/      # FastAPI + SQLAlchemy / GeoAlchemy2 + Alembic
├─ ml/                # Pipeline Open-Meteo riil, preprocessing, training LSTM, evaluasi
│  └─ artifacts/      # model.keras, scaler_x.pkl, scaler_y.pkl, metrics.json, config.json
├─ data/raw/          # Dataset atmosfer riil (aqi_hourly.csv, 26.280 baris) & posko_osm_verified.json
├─ data/processed/    # Windowing terproses siap latih (windows.npz)
├─ docs/              # PRD, prompt desain, prompt implementasi, catatan keputusan teknis
├─ docker-compose.yml # Orkestrasi PostGIS, FastAPI, dan Next.js
└─ Makefile           # Shortcut dev, test, lint, seed, fetch-data, train, evaluate
```

## Prasyarat

- **Node.js** 22+ dan npm 10+
- **Python** 3.11 / 3.12 (proyek diuji pada `3.12.5`)
- **Docker & Docker Compose** (opsional, untuk PostgreSQL 16 + PostGIS 3.4)

---

## Panduan Setup & Menjalankan Secara Lokal

### 1. Salin Environment Variables

```powershell
copy .env.example .env
copy services\api\.env.example services\api\.env
copy apps\web\.env.example apps\web\.env.local
```

Ubah `JWT_SECRET` pada `.env` dan `services/api/.env` dengan string acak minimal 32 karakter sebelum dipakai di lingkungan nyata.

### 2. Pasang Dependensi & Inisialisasi Database (Backend)

```powershell
cd services/api
pip install -r requirements.txt
alembic upgrade head
python scripts/seed_posko.py
python scripts/ingest_now.py
```

Buat akun operator **BPBD** dan petugas **PIC** lewat CLI (kata sandi diminta secara interaktif, tidak ada kata sandi hardcode di kode sumber):

```powershell
# Akun BPBD
python scripts/create_user.py --email bpbd@krakatau-sentinel.local --peran bpbd

# Akun PIC terikat ke posko_id = 1
python scripts/create_user.py --email pic1@krakatau-sentinel.local --peran pic --posko-id 1
```

Jalankan server FastAPI:

```powershell
uvicorn app.main:app --reload --port 8000
```

> Catatan `MODEL_MODE=mock`: bila ingin menguji UI dengan nilai prakiraan deterministik tanpa memuat `model.keras`, atur `MODEL_MODE=mock` di `services/api/.env` (API otomatis menandai respons `is_demo: true` dan UI menampilkan lencana `Data contoh`).

### 3. Pasang Dependensi & Jalankan Frontend (Penting untuk Windows)

> **Peringatan Windows (Symlink / Junction):** Jika workspace dibuka melalui folder junction/symlink, **selalu jalankan perintah `npm` / `next` dari path fisik langsung (`apps/web`)**. Menjalankan Next.js melalui path junction dapat memicu error `ENOENT` pada `.next/routes-manifest.json`.

```powershell
cd apps/web
npm ci
```

#### Penanganan Konflik Port 3000

Secara default `npm run dev` berjalan pada port `3000`. Jika port `3000` sedang dipakai aplikasi lain, jalankan Next.js di port lain seperti `3001`:

```powershell
cd apps/web
npx next dev -p 3001
```

Pastikan origin port tersebut ikut tercantum di `CORS_ORIGINS` pada `services/api/.env` (contoh: `CORS_ORIGINS=http://localhost:3000,http://localhost:3001`).

---

## Menjalankan via Docker Compose (PostGIS + API + Web)

```powershell
copy .env.example .env
# Isi POSTGRES_PASSWORD dan JWT_SECRET pada .env
docker compose up --build
```

Untuk mengisi data posko dan akun awal pada container API:

```powershell
docker compose exec api alembic upgrade head
docker compose exec api python scripts/seed_posko.py
docker compose exec api python scripts/create_user.py --email bpbd@krakatau-sentinel.local --peran bpbd
```

## Melatih Ulang Pipeline ML (LSTM Multi-Step)

Model membutuhkan dataset historis riil di `data/raw/aqi_hourly.csv` (26.280 baris per jam dari Open-Meteo CAMS + ERA5). Skrip pelatihan menolak membuat data sintetis dan akan berhenti bila file CSV tidak ada.

```powershell
python ml/fetch_dataset.py
python ml/preprocess.py
python ml/train.py
python ml/evaluate.py
```

## Linting, Formatting, & Build Gate

```powershell
# Backend FastAPI
cd services/api
python -m ruff check app scripts alembic
python -m black --check app scripts alembic

# Pipeline ML
cd ml
python -m ruff check fetch_dataset.py preprocess.py train.py evaluate.py
python -m black --check fetch_dataset.py preprocess.py train.py evaluate.py

# Frontend Next.js (dari folder apps/web fisik)
cd apps/web
npm run format:check
npm run lint
npm run typecheck
npm run build
```

Lihat [docs/keputusan.md](docs/keputusan.md) untuk rincian sumber data riil, arsitektur, dan asumsi teknis.
