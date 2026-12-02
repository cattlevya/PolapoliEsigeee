# PROMPT IMPLEMENTASI — KRAKATAU SENTINEL

Kamu adalah senior full-stack + ML engineer. Bangun **Krakatau Sentinel** sesuai `docs/PRD-krakatau-sentinel.md` dan desain pada `docs/prompt-ui-krakatau-sentinel.md` (serta file Figma bila tersedia). Kerjakan **per fase**, commit per fase, lalu laporkan ringkas. **Berhenti dan minta persetujuan** di akhir Fase 0, Fase 3, dan Fase 6.

---

## ATURAN WAJIB

1. **PRD adalah sumber kebenaran.** Bila PRD dan prompt ini bertentangan, tanyakan sebelum lanjut.
2. **Dilarang membuat data sintetis untuk pelatihan atau evaluasi model.** Dataset riil diletakkan di `data/raw/aqi_hourly.csv`. Bila file tidak ada, skrip berhenti dengan pesan jelas. Untuk pengembangan UI tersedia `MODEL_MODE=mock` yang wajib menambahkan `"is_demo": true` pada respons dan menampilkan lencana "Data contoh" di UI.
3. Data posko awal (seed) adalah **contoh** (nama posko fiktif, wilayah nyata), ditandai `is_demo = true`.
4. TypeScript `strict`, Python 3.11+ dengan type hint, formatter dan linter wajib lulus (ESLint + Prettier, Ruff + Black).
5. Tidak ada kredensial di repositori. Semua rahasia lewat `.env` (sediakan `.env.example`). Pengguna awal dibuat lewat skrip CLI yang meminta kata sandi, bukan hardcode.
6. Seluruh teks UI dan pesan error API **Bahasa Indonesia**. Kode, nama variabel, dan komentar boleh Inggris.
7. Jangan menambah fitur di luar PRD. Ada celah atau ambiguitas → tanya.
8. Warna UI hanya dari token desain (palet ink/lime/netral + skala AQI).
9. Jangan mengubah file yang sudah disetujui tanpa menyebutkannya di laporan fase.

## STRUKTUR REPO

```
krakatau-sentinel/
├─ apps/web/                # Next.js 15 (App Router, TS, Tailwind, react-leaflet)
├─ services/api/            # FastAPI + SQLAlchemy/GeoAlchemy2 + Alembic
├─ ml/                      # preprocess.py, train.py, evaluate.py, export
│  └─ artifacts/            # model.keras, scaler_x.pkl, scaler_y.pkl, metrics.json, config.json
├─ data/raw/  data/processed/
├─ docs/                    # PRD, prompt desain, catatan keputusan
├─ docker-compose.yml       # db (postgis), api, web
└─ README.md
```

---

## FASE 0 — ORIENTASI (berhenti dan minta persetujuan)

1. Baca PRD dan prompt desain. Periksa isi `data/raw/`.
2. Laporkan: ringkasan pemahaman (≤ 12 baris), daftar pertanyaan, dan **rencana kerja** (urutan fase, perkiraan file utama).
3. Konfirmasi versi: Node, Python, TensorFlow, PostGIS. Pilih versi stabil dan catat di `docs/keputusan.md`.

## FASE 1 — FONDASI

- Scaffold monorepo sesuai struktur. `docker-compose.yml` untuk PostGIS, API, web; `Makefile`/skrip: `dev`, `test`, `lint`, `seed`, `train`.
- Backend: konfigurasi (pydantic-settings), koneksi DB, Alembic, endpoint `/api/health`, format error seragam `{kode, pesan}`, CORS terbatas, logging terstruktur.
- Frontend: Next.js + Tailwind dengan **design tokens** dari desain (CSS variables untuk warna, radius, spasi; DM Sans via `next/font`), layout dasar, klien API bertipe (generate tipe dari OpenAPI atau tulis zod schema).
- CI sederhana (GitHub Actions): lint + test.

## FASE 2 — DATABASE, SEED, LOGIKA SPASIAL

1. Model dan migrasi: `posko`, `telemetri_atmosfer`, `prediksi_aqi`, `pengguna`, `audit_posko` (lihat PRD §8). `sisa_kapasitas` sebagai generated column. Indeks GiST pada `geom`.
2. Modul `geo.py`:
   - `haversine_km(lat1, lon1, lat2, lon2)` dengan R = 6371,0088 km, kawah = (−6,1021; 105,4230).
   - `buffer_geodesik(pusat, radius_km)` → poligon GeoJSON (64+ titik, geodesik via `pyproj.Geod`).
   - `klasifikasi_status(posko, radius_aman)` sesuai aturan PRD §6 (Berisiko > Penuh > Waspada > Aman).
3. Skrip seed: ±12 posko contoh di pesisir Banten (Anyer, Carita, Labuan, Cinangka) dan Lampung Selatan (Kalianda, Rajabasa, Ketapang) dengan sebaran jarak yang mencakup semua zona. `is_demo = true`.
4. Skrip `create_user` (CLI) untuk `bpbd` dan `pic` (PIC wajib punya `posko_id`).
5. **Tes:** Haversine terhadap pasangan titik dengan jarak diketahui (toleransi 0,5%), klasifikasi status pada kasus batas (tepat di radius, kapasitas 85%/100%), luas buffer mendekati πr².

## FASE 3 — PIPELINE ML (berhenti dan minta persetujuan)

Implementasi di `ml/` sesuai PRD §10:
1. `preprocess.py`: baca CSV, validasi kolom dan rentang, indeks waktu, interpolasi linier berbasis waktu (catat jumlah titik terinterpolasi), split kronologis 70/15/15 **sebelum** fit scaler, MinMax fit hanya di train, scaler target terpisah, sliding window (24×8 → 3).
2. `train.py`: Keras Sequential LSTM(64) → Dropout(0,2) → Dense(32, ReLU) → Dense(3); Huber(δ=1,0); Adam(1e-3); batch 64; maks 50 epoch; EarlyStopping(patience=10, restore_best_weights). Seed acak tetap untuk reprodusibilitas. Simpan kurva loss.
3. `evaluate.py`: inverse transform ke skala AQI; RMSE, MAE, R², MAPE (pengaman pembagi nol) **per horizon**, dan **baseline persistensi** sebagai pembanding; tulis `metrics.json` dan grafik aktual vs prediksi (PNG).
4. Simpan artefak + `config.json` (versi, tanggal, hash dataset, hiperparameter).
5. Ukur latensi inferensi per sampel (rata-rata dan p95) pada mesin uji dan catat apa adanya.
6. **Tes:** bentuk tensor (N,24,8)/(N,3); tidak ada kebocoran (indeks waktu train < val < test); inverse transform bolak-balik konsisten.

Laporkan metrik sebenarnya dan perilaku model pada lonjakan. **Jangan menyetel metrik agar terlihat bagus.**

## FASE 4 — API LENGKAP

Implementasikan semua endpoint PRD §9:
- Auth: login (argon2/bcrypt), JWT berumur pendek, dependency `require_role`, aturan PIC hanya boleh mengubah `posko_id` miliknya.
- Posko: `GET /api/posko/all?radius_aman=` mengembalikan GeoJSON `FeatureCollection` dengan properti `jarak_kawah_km`, `status_tampil`, `sisa_kapasitas`; CRUD (bpbd); `PATCH /{id}/kondisi` dengan validasi (`0 ≤ jumlah_pengungsi ≤ kapasitas_total`) dan penulisan `audit_posko` dalam satu transaksi.
- Zona: `/api/zona` (KRB 5/10/20 km + cincin udara 50 km, tipe fitur dibedakan).
- AQI: `/current`, `/forecast`, `/history`, `/alerts`; kategori US-EPA; penanda `data_usang` bila data > 2 jam.
- `/api/model/metrics` (bpbd) membaca `metrics.json`.
- **Ingest terjadwal** (APScheduler, tiap jam): ambil data kualitas udara dan cuaca terbaru dari penyedia terbuka yang menyajikan data CAMS (mis. Open-Meteo; **periksa dokumentasi terkini untuk nama parameter dan satuan**, kecepatan angin dikonversi ke knot), mapping ke 8 fitur, simpan, jalankan inferensi dari 24 jam terakhir, simpan prediksi. Bila gagal: log, pertahankan data terakhir, jangan crash.
- Dokumentasi OpenAPI lengkap dengan contoh respons.
- **Tes:** kontrak tiap endpoint, otorisasi (PIC tidak bisa mengubah posko lain; publik tidak bisa menulis), kueri filter < 200 ms dengan 200 posko seed (benchmark), perilaku saat ingest gagal.

## FASE 5 — FRONTEND: SISTEM DESAIN DAN KOMPONEN

Terapkan desain dari Figma/prompt desain:
- Komponen: rail navigasi, tab pill, tombol, input, stepper, segmented, toggle, status pill posko, pill AQI, kartu posko (ringkas/terpilih/mobile), bar kapasitas, strip prakiraan AQI, kartu detail melayang/bottom sheet, banner, toast, skeleton, empty state, offline bar.
- Peta (`react-leaflet`, **dynamic import tanpa SSR**): basemap CartoDB Positron + OSM, overlay Posko (GeoJSON), KRB (GeoJSON), Himawari (image overlay/tile), DEMNAS (WMS); layer switcher (SKF-05); marker berwarna sesuai status; cincin zona; slider radius aman yang memperbarui marker secara reaktif tanpa reload (SKF-08); kontrol cari dan "lokasi saya".
- Aksesibilitas: fokus terlihat, label ARIA, kontras ≥ 4,5:1, target sentuh ≥ 44 px, status selalu ikon + teks.
- Storybook opsional; minimal halaman `/dev/komponen` untuk inspeksi.

## FASE 6 — FRONTEND: TIGA TAMPILAN (berhenti dan minta persetujuan)

Rute dan layar mengikuti desain:
- **Publik (`/`)**: C1 Beranda Peta, C2 Detail Posko (sheet), C3 Kualitas Udara, C4 Info Zona. Mobile-first.
- **BPBD (`/bpbd/...`, login)**: A1 Command Center, A2 Prakiraan AQI, A3 Kelola Posko, A4 Performa Model, panel notifikasi.
- **PIC (`/pic/...`, login)**: B1 Beranda Posko, B2 Form Pembaruan, B3 Berhasil/Antrean offline, B4 Riwayat.
- Middleware proteksi rute berbasis peran; redirect yang jelas setelah login.
- Data via SWR/TanStack Query, polling 60 detik, state: memuat (skeleton), kosong, galat, offline/data usang.
- Form PIC: validasi sisi klien dan server, antrean offline (IndexedDB) dengan kirim ulang otomatis saat online.
- Label **"AQI wilayah"** (bukan "AQI di posko").
- Tampilkan lencana "Data contoh" bila `is_demo` atau mode mock aktif.

## FASE 7 — UJI, KINERJA, KEAMANAN

- Backend: `pytest` + coverage; Frontend: Vitest (komponen/logika), Playwright (alur E2E: publik cari posko → detail → tel/rute; BPBD login → pilih posko → ubah radius; PIC login → update → konfirmasi, termasuk skenario offline).
- Kinerja: Lighthouse pada peta (initial load ≤ 2,5 s pada profil koneksi standar), benchmark API p95 < 200 ms.
- Keamanan: rate limit login, header keamanan, validasi input, tinjau dependensi (`pip-audit`, `npm audit`), pastikan tidak ada rahasia di git.
- Laporkan hasil terukur apa adanya, termasuk yang belum memenuhi target.

## FASE 8 — DOKUMENTASI DAN SERAH TERIMA

- `README.md`: prasyarat, `docker compose up`, cara menyalakan `MODEL_MODE=mock`, cara melatih ulang (`make train`), cara membuat pengguna, struktur proyek.
- `docs/keputusan.md`: keputusan teknis dan asumsi.
- `docs/pengujian.md`: hasil uji dan metrik model sebenarnya (tabel per horizon + baseline).
- Daftar ketidaksesuaian dengan PRD (jika ada) dan rekomendasi pengembangan lanjutan.

---

## FORMAT LAPORAN PER FASE

1. Yang selesai (file utama). 2. Hasil uji/terukur. 3. Asumsi dan penyimpangan dari PRD. 4. Pertanyaan/keputusan yang dibutuhkan. 5. Langkah berikutnya.
