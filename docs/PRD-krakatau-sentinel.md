# PRD — KRAKATAU SENTINEL

Sistem terpadu peramalan AQI multi-step (LSTM) dan WebGIS posko evakuasi pasca-erupsi Gunung Anak Krakatau.

| | |
|---|---|
| Versi | 1.0 (draf) |
| Tim | Haydar Ali Furqon, Putri Isnaini Laksita Utami, Ali Muhammad Firdaus |
| Institusi | Informatika, Fakultas Teknik, Universitas Jenderal Soedirman |
| Mata kuliah | Pengenalan Pola (model) dan Sistem Informasi Geografis (WebGIS) |
| Dokumen terkait | `prompt-ui-krakatau-sentinel.md` (desain), `prompt-implementasi-krakatau-sentinel.md` (pembangunan) |

---

## 1. Ringkasan

Krakatau Sentinel membantu BPBD, petugas posko, dan warga memilih posko evakuasi yang aman **dari lontaran kawah maupun dari sebaran abu/SO₂**. Sistem menampilkan posko, zona bahaya, kondisi udara saat ini, dan prakiraan AQI 3 jam ke depan (H+1, H+2, H+3) dalam satu website.

**Masalah:** model prediksi AQI biasanya berdiri sendiri, terpisah dari peta posko, sehingga pengambil keputusan berisiko mengarahkan warga ke posko di koridor sebaran debu. Stasiun darat juga hanya memberi analisis setelah kejadian.

**Solusi:** model LSTM multi-step dihubungkan langsung ke WebGIS command center, lalu diberi tampilan publik dan antarmuka update lapangan untuk petugas posko.

## 2. Tujuan dan metrik keberhasilan

| Tujuan | Metrik | Target |
|---|---|---|
| Prakiraan AQI akurat | RMSE, MAE, R², MAPE pada test set (15% terakhir, kronologis) per horizon | Dilaporkan lengkap untuk H+1..H+3. Target R² ditetapkan setelah baseline; **tidak ada angka yang dikarang** |
| Peta cepat dimuat | Initial load peta | ≤ 2,5 detik (koneksi standar) |
| Filter spasial cepat | Latensi API penapisan posko | < 200 ms (p95, ≤ 200 posko) |
| Layanan andal | Ketersediaan backend | ≥ 99,5% (target operasional, diukur saat uji) |
| Update lapangan mudah | Waktu PIC menyelesaikan satu pembaruan | ≤ 30 detik |
| Keputusan cepat terbaca | Uji 5 detik: AQI, status aman/berisiko, sisa kapasitas | Terbaca oleh ≥ 4 dari 5 penguji |

## 3. Pengguna dan peran (RBAC)

| Peran | Autentikasi | Perangkat | Hak akses |
|---|---|---|---|
| **Operator BPBD** (`bpbd`) | Login | Desktop | Semua data; CRUD posko; ubah kondisi posko mana pun; lihat performa model; atur slider radius aman; lihat notifikasi |
| **Petugas posko** (`pic`) | Login, terikat **satu posko** | Mobile | Lihat dan ubah kondisi **posko miliknya saja** (jumlah pengungsi, logistik, faskes medis, catatan); lihat riwayat updatenya |
| **Publik** | Tanpa login | Mobile-first | Baca saja: peta, posko, AQI, prakiraan, info zona. Kontak PIC ditampilkan sesuai SKF-07 |

Analis/peneliti dan instansi kesehatan tidak punya peran sendiri: analis memakai akun BPBD (tab Performa Model), instansi kesehatan memakai tampilan publik.

## 4. Skenario utama (user stories)

**Publik**
- P-1: Sebagai warga, saya ingin melihat posko aman terdekat yang masih punya tempat agar bisa langsung menuju ke sana.
- P-2: Sebagai warga, saya ingin tahu AQI sekarang dan 3 jam ke depan beserta saran kesehatan.
- P-3: Sebagai relawan, saya ingin menelepon PIC posko dan membuka rute di aplikasi peta.

**BPBD**
- B-1: Sebagai operator, saya ingin melihat seluruh posko, zona KRB, dan prakiraan AQI di satu layar agar bisa memutuskan pengalihan warga.
- B-2: Sebagai operator, saya ingin memfilter posko dengan slider radius aman agar posko di dalam radius langsung ditandai berisiko.
- B-3: Sebagai operator, saya ingin menambah atau mengubah data posko dan melihat posko yang berada di dalam zona bahaya.
- B-4: Sebagai analis, saya ingin melihat metrik model dan grafik aktual vs prediksi per horizon.

**PIC**
- C-1: Sebagai PIC, saya ingin memperbarui jumlah pengungsi dan status logistik dengan beberapa ketukan, termasuk saat sinyal buruk.

## 5. Ruang lingkup

**Termasuk (v1):**
- Peta interaktif, marker posko berstatus, cincin KRB, zona waspada udara, layer switcher (SKF-01..08).
- Ingest data atmosfer per jam, inferensi LSTM H+1..H+3, penyimpanan riwayat.
- Tiga tampilan: Command Center, Update Posko, Peta Publik.
- Autentikasi dan RBAC dua peran, audit log pembaruan posko.
- Halaman performa model.

**Tidak termasuk (v1):**
- Routing jaringan jalan di dalam sistem (rute berupa tautan ke aplikasi peta).
- Prediksi arah sebaran per titik/downwind per posko. AQI ditampilkan **per wilayah** karena dataset hanya satu deret waktu (CAMS di titik Selat Sunda dan AWS Anyer).
- Notifikasi push/SMS, aplikasi native, multi-gunung.
- Pelatihan ulang model otomatis (dilakukan manual lewat skrip).

## 6. Kebutuhan fungsional

| Kode | Kebutuhan | Prioritas |
|---|---|---|
| SKF-01 | Peta interaktif Selat Sunda (zoom, pan, fit bounds) | Tinggi |
| SKF-02 | Marker posko dengan warna dinamis sesuai status keterisian | Tinggi |
| SKF-03 | Poligon buffer KRB III/II/I = 5/10/20 km berpusat di kawah | Tinggi |
| SKF-04 | Jarak Haversine posko ke kawah (kawah: −6,1021; 105,4230) | Tinggi |
| SKF-05 | Layer switcher: CartoDB Positron (default), OSM; overlay Posko, KRB, Himawari, DEMNAS | Sedang |
| SKF-06 | Monitoring AQI, PM2.5, PM10, SO₂, CO, angin, suhu, kelembapan | Tinggi |
| SKF-07 | Popup/panel detail posko: kapasitas, sisa, logistik, faskes, kontak PIC | Tinggi |
| SKF-08 | Slider radius aman untuk memfilter posko | Sedang |
| FR-09 | Prakiraan AQI H+1, H+2, H+3 dengan kategori US-EPA | Tinggi |
| FR-10 | Login, RBAC (`bpbd`, `pic`), sesi JWT | Tinggi |
| FR-11 | PIC memperbarui kondisi posko miliknya; `sisa_kapasitas` terhitung otomatis | Tinggi |
| FR-12 | CRUD posko oleh BPBD, dengan validasi koordinat dan kapasitas | Tinggi |
| FR-13 | Halaman performa model (RMSE, MAE, R², MAPE per horizon; aktual vs prediksi) | Sedang |
| FR-14 | Banner peringatan berdasarkan kategori AQI prakiraan dan data usang | Sedang |
| FR-15 | Audit log setiap perubahan kondisi posko (siapa, kapan, nilai lama/baru) | Sedang |
| FR-16 | Antrean offline pada form PIC (kirim ulang saat online) | Sedang |
| FR-17 | Ekspor GeoJSON (RFC 7946) data posko dan zona | Rendah |

### Aturan status posko (urutan prioritas)

1. **Berisiko**: `jarak_kawah_km ≤ radius_aman` (default 20 km; slider dapat diubah). Dikeluarkan dari rekomendasi alokasi baru.
2. **Penuh**: `sisa_kapasitas = 0`.
3. **Waspada**: keterisian ≥ 85%, atau `status_logistik` ∈ {Menipis, Kritis}.
4. **Aman**: selain di atas.

Status AQI memakai kategori US-EPA: Baik 0–50, Sedang 51–100, Tidak Sehat bagi Kelompok Sensitif 101–150, Tidak Sehat 151–200, Sangat Tidak Sehat 201–300, Berbahaya 301–500.

## 7. Kebutuhan non-fungsional

- **Kinerja:** initial load peta ≤ 2,5 s; kueri penapisan spasial < 200 ms; inferensi model dicatat terpisah (target spesifikasi < 1,5 ms per sampel di server uji, diukur dan dilaporkan apa adanya).
- **Keandalan:** ketersediaan ≥ 99,5%; bila ingest eksternal gagal, tampilkan data terakhir dengan penanda "data usang" (> 2 jam) dan jangan menghentikan layanan.
- **Kegunaan:** responsif (desktop, tablet, HP), kontras tinggi (≥ 4,5:1, angka kritis 7:1), target sentuh ≥ 44 px, status tidak bergantung warna saja.
- **Interoperabilitas:** GeoJSON RFC 7946, koordinat EPSG:4326.
- **Keamanan:** kata sandi di-hash (argon2/bcrypt), JWT berumur pendek, CORS dibatasi, rate limit pada login, tidak ada kredensial di repositori.
- **Privasi:** hanya nomor kontak PIC yang ditampilkan publik; tidak ada data pribadi pengungsi (hanya jumlah agregat).
- **Bahasa:** seluruh UI Bahasa Indonesia; zona waktu WIB.

## 8. Model data

**posko** (PostGIS): `id`, `nama_posko` (150), `wilayah` (100), `latitude`, `longitude`, `geom` (Point, 4326), `kapasitas_total`, `jumlah_pengungsi`, `sisa_kapasitas` (generated), `status_logistik` (Aman/Menipis/Kritis), `fasilitas_medis` (bool), `kontak_pic` (50), `catatan`, `diperbarui_pada`, `is_demo` (bool). Kolom `jarak_kawah_km` dihitung (API/view), bukan sumber kebenaran.

**telemetri_atmosfer**: `waktu` (PK, WIB/UTC konsisten), `aqi_us`, `pm25`, `pm10`, `so2`, `co`, `wind_speed` (knot), `temp_c`, `humidity_pct`, `sumber`, `diinterpolasi` (bool).

**prediksi_aqi**: `id`, `waktu_dasar`, `h1`, `h2`, `h3`, `versi_model`, `dibuat_pada`.

**pengguna**: `id`, `email` (unik), `password_hash`, `peran` (`bpbd`|`pic`), `posko_id` (wajib untuk `pic`).

**audit_posko**: `id`, `posko_id`, `pengguna_id`, `waktu`, `nilai_lama` (JSON), `nilai_baru` (JSON).

## 9. Spesifikasi API (ringkas)

| Metode | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/auth/login` | publik | Mengembalikan JWT |
| GET | `/api/auth/me` | login | Profil dan peran |
| GET | `/api/posko/all?radius_aman=` | publik | GeoJSON FeatureCollection + `jarak_kawah_km`, `status_tampil` |
| GET | `/api/posko/{id}` | publik | Detail posko |
| POST/PUT/DELETE | `/api/posko[/{id}]` | `bpbd` | Kelola posko |
| PATCH | `/api/posko/{id}/kondisi` | `pic` (miliknya), `bpbd` | Ubah jumlah pengungsi, logistik, faskes, catatan |
| GET | `/api/zona` | publik | GeoJSON buffer 5/10/20 km (geodesik) + cincin 50 km |
| GET | `/api/aqi/current` | publik | Data terbaru + kategori + `diperbarui_pada` |
| GET | `/api/aqi/forecast` | publik | H+1..H+3 + kategori + `versi_model` |
| GET | `/api/aqi/history?hours=` | publik | Deret waktu aktual dan prediksi |
| GET | `/api/model/metrics` | `bpbd` | Metrik per horizon dari `metrics.json` |
| GET | `/api/alerts` | publik | Peringatan turunan |
| GET | `/api/health` | publik | Status layanan, umur data, versi model |

Semua respons error memakai format seragam `{ "kode": "...", "pesan": "..." }` dalam Bahasa Indonesia.

## 10. Spesifikasi ML

- **Data:** 26.280 baris per jam (≈ 3 tahun), 8 fitur: `aqi_us, pm25, pm10, so2, co, wind_speed (knot), temp_c, humidity_pct`. Sumber: CAMS/ECMWF, AWS Anyer; konteks aktivitas dari PVMBG.
- **Preprocessing:** interpolasi linier berbasis waktu; MinMax [0,1] **di-fit hanya pada data latih**; scaler terpisah untuk target AQI (untuk inverse transform).
- **Windowing:** input 24×8, target 3 langkah (AQI H+1..H+3).
- **Split:** kronologis 70/15/15, tanpa shuffle.
- **Arsitektur:** LSTM(64) → Dropout(0,2) → Dense(32, ReLU) → Dense(3, linear).
- **Training:** Huber (δ=1,0), Adam (lr=0,001), batch 64, maks 50 epoch, EarlyStopping (patience 10) pada val_loss.
- **Evaluasi:** RMSE, MAE, R², MAPE per horizon pada skala AQI asli; MAPE memakai pengaman pembagi nol. Disarankan menyertakan baseline persistensi (nilai AQI terakhir) sebagai pembanding.
- **Artefak:** `model.keras`, `scaler_x.pkl`, `scaler_y.pkl`, `metrics.json`, `config.json` (versi, tanggal latih, hash dataset).
- **Integritas data:** tidak ada data sintetis pada pelatihan dan evaluasi. Mode `MODEL_MODE=mock` hanya untuk pengembangan UI dan wajib menandai respons dengan `is_demo: true`.

## 11. Arsitektur

Tiga lapis: **Next.js 15 + Tailwind + Leaflet** (presentasi) → **FastAPI + Uvicorn + TensorFlow/Keras** (API dan inferensi) → **PostgreSQL + PostGIS** (SQLite hanya sebagai opsi pengembangan ringan; jarak tetap dihitung Haversine di aplikasi agar hasilnya sama di kedua basis data).

Ingest per jam (scheduler di backend): ambil data kualitas udara dan cuaca terbaru dari penyedia terbuka (mis. Open-Meteo, yang menyajikan data CAMS), validasi, interpolasi celah kecil, simpan ke `telemetri_atmosfer`, jalankan inferensi dari 24 jam terakhir, simpan ke `prediksi_aqi`. Frontend memperbarui lewat polling (60 detik).

## 12. Desain dan UX

Mengikuti `prompt-ui-krakatau-sentinel.md`: rail ikon + panel daftar posko + peta terang + kartu detail melayang; satu aksen lime; Bahasa Indonesia. **Penyesuaian karena keterbatasan data:** semua tempat yang menulis "AQI di posko" ditampilkan sebagai **"AQI wilayah"** (satu nilai regional untuk Selat Sunda).

## 13. Risiko dan asumsi

| Risiko / asumsi | Mitigasi |
|---|---|
| Radius pada dua laporan berbeda (5/20/50 vs 5/10/20) | Keputusan: KRB resmi 5/10/20 km + zona waspada udara 50 km terpisah. Revisi teks laporan Pengenalan Pola agar konsisten |
| Akurasi menurun pada horizon panjang (H+3) | Laporkan per horizon; sertakan baseline; tampilkan ketidakpastian secara jujur di UI ("perkiraan") |
| AQI hanya satu deret regional | Dinyatakan di UI dan dokumen; pengembangan lanjut: multi-titik |
| Sumber data eksternal tidak tersedia | Cache terakhir + penanda data usang |
| Data posko adalah contoh | Kolom `is_demo`, label di dokumen handoff; ganti dengan data BPBD bila tersedia |
| Dataset 26.280 baris harus disediakan tim | Pipeline gagal dengan pesan jelas bila file tidak ada; tidak membuat data pengganti |
| Klaim inferensi < 1,5 ms | Diukur dan dilaporkan apa adanya pada perangkat uji |

## 14. Rencana tahap

1. Pustaka dan dataset → 2. Preprocessing dan windowing → 3. Pelatihan LSTM → 4. Evaluasi H+1..H+3 → 5. API FastAPI dan WebGIS → 6. Integrasi, uji, laporan. (Rincian eksekusi ada di prompt implementasi.)

## 15. Pertanyaan terbuka

1. Siapa penyedia data posko nyata (BPBD) dan bolehkah dipublikasikan? Sementara memakai data contoh.
2. Apakah demo akan dihosting publik atau cukup lokal/Docker saat presentasi?
3. Apakah layer Himawari dan DEMNAS cukup berupa tile/WMS pihak ketiga, atau perlu disimpan lokal?
