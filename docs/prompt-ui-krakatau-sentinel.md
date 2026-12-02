# PROMPT UI/UX — KRAKATAU SENTINEL

Kamu adalah product designer senior untuk sistem tanggap darurat. Rancang UI/UX **Krakatau Sentinel**: satu website yang menggabungkan (1) WebGIS pemetaan posko evakuasi dan (2) peramalan AQI multi-step berbasis LSTM untuk pasca-erupsi Gunung Anak Krakatau (Selat Sunda). Kerjakan bertahap per fase di bawah dan **tunggu persetujuan di akhir Fase 0 dan Fase 3** sebelum lanjut.

---

## 0. KONTEKS PRODUK

**Tujuan:** membantu keputusan evakuasi lebih cepat dan tepat. Peta menunjukkan posko mana yang aman dari lontaran kawah *dan* dari sebaran abu/SO₂, plus prakiraan AQI 3 jam ke depan.

**Tiga tampilan (2 login, 1 publik):**

| Tampilan | Pengguna | Perangkat utama | Tugas utama |
|---|---|---|---|
| **A. Command Center** (login) | Operator BPBD Banten/Lampung, analis | Desktop | Pantau semua posko, zona bahaya, AQI + prakiraan; putuskan pengalihan warga; kelola data posko; lihat performa model |
| **B. Update Posko** (login) | Petugas posko (PIC) | HP, sinyal sering buruk | Perbarui jumlah pengungsi, status logistik, fasilitas medis dalam ≤ 30 detik |
| **C. Peta Publik** (tanpa login) | Warga, relawan, instansi kesehatan | HP (mobile-first), desktop responsif | Temukan posko aman terdekat yang masih punya tempat, cek AQI sekarang dan H+1..H+3, hubungi PIC |

**Data yang ditampilkan (dari spesifikasi sistem):**
- Posko: nama, wilayah, koordinat, kapasitas total, jumlah pengungsi, sisa kapasitas, status logistik (Aman/Menipis/Kritis), fasilitas medis, kontak PIC, jarak ke kawah (Haversine), waktu update terakhir.
- Kawah: Anak Krakatau, 6,1021° LS, 105,4230° BT.
- Zona bahaya (cincin konsentris di kawah): **5 km = KRB III (bahaya mutlak), 10 km = KRB II, 20 km = KRB I**, ditambah **50 km = zona waspada kualitas udara** (garis putus-putus, beda dari KRB).
- Kualitas udara: AQI aktual (US-EPA 0–500), PM2.5, PM10, SO₂, CO, kecepatan/arah angin, suhu, kelembapan; prakiraan AQI **H+1, H+2, H+3**.
- Kategori AQI: Baik 0–50, Sedang 51–100, Tidak Sehat bagi Kelompok Sensitif 101–150, Tidak Sehat 151–200, Sangat Tidak Sehat 201–300, Berbahaya 301–500.
- Metrik model per horizon: RMSE, MAE, R², MAPE.
- Layer peta: basemap terang (CartoDB Positron-like), citra satelit termal Himawari, elevasi DEMNAS, sebaran polutan, arah angin.

---

## 1. REFERENSI DESAIN (gambar terlampir)

Ambil **struktur dan karakternya**, bukan kontennya (jangan ada elemen logistik/kurir/Stockholm):

- **Rail ikon sempit** di kiri, lalu **panel daftar** (lebar ±300 px) dengan judul, tombol menu, dan **toggle tab pill hitam** ("On the way / Delivered" → "Aman / Berisiko").
- **Kartu terpilih** mengembang: border hitam tebal, progress bar tipis berwarna lime, grid 3 kolom info kecil, baris orang dengan avatar + tombol bulat chat/telepon, tautan "riwayat & detail" dengan chevron.
- **Kartu lain** ringkas: dua baris teks + **status pill** di kanan (lime = aktif, ungu muda = baru, outline abu = selesai).
- **Peta terang monokrom** memenuhi sisanya, label tebal di titik utama, rute putus-putus (sebelum) dan solid hitam (sesudah).
- **Kartu detail melayang di bawah peta** (rounded besar, bayangan lembut) berisi 4–5 kolom label kecil di atas nilai + tombol outline di kanan.
- Kontrol peta bulat putih di kanan atas (cari, lokasi saya).
- Gaya keseluruhan: bersih, banyak ruang putih, sudut membulat (12–16 px kartu, pill penuh), tipografi sans geometris (DM Sans), kontras tinggi hitam-putih dengan **satu aksen lime**.

**Pemetaan konsep:** paket → posko · "On the way/Delivered" → "Aman/Berisiko" · rute → cincin zona + garis jarak ke kawah · kurir → PIC posko · progress bar → keterisian kapasitas · kartu bawah → detail posko terpilih.

---

## 2. ATURAN WAJIB

1. Seluruh teks UI **Bahasa Indonesia**, nada tenang, lugas, tanpa jargon ML di tampilan publik.
2. Data mockup **fiktif** dan diberi label "Contoh data" di dokumen handoff, bukan di UI. Nama wilayah boleh nyata (Kalianda, Rajabasa, Anyer, Carita, Labuan), nama posko fiktif.
3. **Warna hanya dari palet di Fase 1.** Warna di luar palet hanya skala AQI (semantik standar). Jalankan audit warna otomatis di akhir.
4. **Jangan mengandalkan warna saja:** setiap status wajib punya ikon + teks.
5. Target sentuh min. 44×44 px di mobile. Kontras teks min. 4,5:1 (7:1 untuk angka kritis seperti AQI dan sisa kapasitas).
6. Situasi darurat: informasi terpenting (AQI, status aman/berisiko, sisa kapasitas) terbaca dalam **5 detik**. Uji dengan screenshot kecil.
7. Setiap layar punya state: normal, memuat (skeleton), kosong, galat, dan **offline/data usang** ("Terakhir diperbarui 14 menit lalu").
8. Jangan mengarang fitur di luar daftar layar. Ada keraguan → tanya.

---

## FASE 0 — PERSIAPAN (berhenti dan minta persetujuan)

1. Pastikan koneksi ke Figma aktif; buat file **"Krakatau Sentinel — UI"** dengan halaman: Cover, Tokens, Komponen, Publik, Command Center, Update Posko, Audit.
2. Analisis referensi: tulis ≤ 10 baris apa yang dipertahankan dan diubah.
3. Ajukan **rencana singkat** (daftar frame, urutan kerja) dan **tunggu persetujuan**.

## FASE 1 — TOKENS (Variables & Styles)

**Palet (turunan referensi):**
- Ink `#111111` (teks, tab aktif, border kartu terpilih)
- Lime `#C6F432` (aksen utama, status Aman, progress)
- Paper `#F4F4F1` (latar peta/halaman), Surface `#FFFFFF`, Line `#E3E3DE`, Muted `#6B6B66`
- Semantik status posko: Aman = Lime + teks Ink · Waspada `#F2A93B` · Berisiko `#E5484D` · Penuh `#3A3A3A` + teks putih · Baru/Info `#E4D4FA`
- Skala AQI (hanya untuk AQI): `#00E400` `#FFFF00` `#FF7E00` `#FF0000` `#8F3F97` `#7E0023`
- Zona di peta: KRB III merah 25% isi + garis solid, KRB II oranye 18%, KRB I kuning 14%, zona udara 50 km garis putus-putus Ink tanpa isi.

**Tipografi:** DM Sans (angka tabular). Skala: Display 28/32, Judul 20/28, Subjudul 16/24, Isi 14/20, Label 12/16, Angka AQI besar 48/52.
**Spasi:** kelipatan 4. **Radius:** 8 / 12 / 16 / pill. **Elevasi:** 2 tingkat (kartu, melayang).
Buat Variables untuk warna, spasi, radius; Text Styles; Effect Styles. Siapkan mode **Terang** (utama) dan **Gelap** (opsional, khusus Command Center untuk ruang kendali).

## FASE 2 — KOMPONEN (dengan variant dan auto layout)

- Rail navigasi ikon (state aktif), tab toggle pill, tombol (primer hitam, sekunder outline, ikon bulat), input, stepper (+/−), segmented control, toggle.
- **Status pill posko** (Aman, Waspada, Berisiko, Penuh) dan **pill AQI** (6 kategori).
- **Kartu posko** (ringkas, terpilih/mengembang, versi mobile), bar keterisian kapasitas (normal/hampir penuh/penuh), baris info 3 kolom, baris PIC (avatar, chat, telepon).
- **Kartu detail melayang** peta (versi desktop dan bottom sheet mobile).
- **Strip prakiraan AQI** (Sekarang, H+1, H+2, H+3) dengan panah tren.
- Marker peta: kawah, posko (4 status, terpilih), posisi saya; legenda zona; kontrol peta bulat; layer switcher; arah angin.
- Grafik: garis AQI aktual vs prediksi, batang metrik per horizon, tabel data.
- Banner peringatan (info, waspada, darurat), toast, skeleton, empty state, offline bar.

## FASE 3 — TAMPILAN C: PETA PUBLIK (mobile-first, lalu desktop) — berhenti dan minta persetujuan

1. **C1 Beranda Peta:** banner AQI kompak di atas (angka besar, kategori, prakiraan H+1..H+3), peta, **bottom sheet** daftar posko terdekat berurutan jarak. Filter chip: "Aman saja", "Masih ada tempat", "Ada faskes". Default: hanya posko di luar zona bahaya.
2. **C2 Detail Posko** (sheet mengembang): status, jarak ke kawah dan dari lokasi saya, bar kapasitas + sisa tempat, status logistik, faskes, AQI di posko, tombol **Telepon PIC** dan **Buka rute**, waktu update.
3. **C3 Kualitas Udara:** AQI sekarang, grafik aktual + prakiraan 3 jam, saran per kategori (anak, lansia, sensitif), rincian PM2.5/PM10/SO₂/CO.
4. **C4 Info Zona:** legenda cincin 5/10/20/50 km dengan arti dan tindakan sederhana.
5. Versi desktop responsif mengikuti pola Command Center versi ringan (tanpa menu admin).

## FASE 4 — TAMPILAN A: COMMAND CENTER (desktop 1440 px)

1. **A0 Login** sederhana: logo, email, kata sandi, bantuan.
2. **A1 Command Center (layar utama, paling dekat referensi):** rail ikon · panel daftar posko dengan tab **Aman / Berisiko / Semua** · kartu terpilih mengembang (bar kapasitas, grid: wilayah, jarak kawah, sisa kapasitas, logistik; baris PIC dengan tombol chat/telepon; "Riwayat dan detail") · peta tengah dengan kawah, cincin KRB + zona udara 50 km, marker posko berwarna status, garis jarak posko-kawah saat dipilih, panah angin · **kartu AQI melayang kanan atas** (sekarang + H+1..H+3) · **kartu detail melayang bawah** (posko terpilih: dari, wilayah, AQI di posko, jarak, update terakhir, tombol "Hubungi PIC" dan "Alihkan warga"). Tambahkan **slider radius aman** (filter posko di luar jarak tertentu).
3. **A2 Prakiraan AQI:** grafik besar aktual vs prediksi, 8 fitur terbaru (AQI, PM2.5, PM10, SO₂, CO, angin, suhu, kelembapan), layer sebaran polutan di peta mini.
4. **A3 Kelola Posko:** tabel (cari, filter, urut) + panel tambah/ubah posko (nama, wilayah, koordinat, kapasitas, kontak PIC), penanda posko yang jatuh di dalam zona bahaya.
5. **A4 Performa Model:** kartu RMSE, MAE, R², MAPE untuk H+1/H+2/H+3, grafik aktual vs prediksi, ringkasan konfigurasi model (lookback 24 jam, horizon 3 jam).
6. Panel notifikasi peringatan (lonceng di rail) dengan 3 tingkat.

## FASE 5 — TAMPILAN B: UPDATE POSKO (mobile 390 px)

1. **B0 Login** ramah jempol.
2. **B1 Beranda Posko:** nama posko, status, ringkasan kapasitas, tombol utama besar **"Perbarui kondisi"**, waktu update terakhir.
3. **B2 Form Pembaruan** (satu layar, tanpa scroll panjang): stepper jumlah pengungsi (+/− dan ketik), segmented status logistik Aman/Menipis/Kritis, toggle faskes medis, catatan opsional, tombol **Kirim**. Sisa kapasitas terhitung otomatis dan langsung terlihat.
4. **B3 Berhasil / Antrean offline:** konfirmasi jelas; bila offline, tampilkan "Tersimpan, akan terkirim saat ada sinyal".
5. **B4 Riwayat pembaruan** (daftar singkat).

## FASE 6 — AUDIT DAN HANDOFF

- Audit warna otomatis (hanya palet + skala AQI), kontras, ukuran sentuh, konsistensi variable/style.
- Screenshot tiap layar kecil untuk **uji 5 detik** (bisakah terbaca: AQI, aman/berisiko, sisa kapasitas?).
- Prototipe alur: Publik (C1→C2→telepon/rute), BPBD (A0→A1→pilih posko→hubungi PIC), PIC (B0→B1→B2→B3).
- Halaman handoff: daftar komponen, token, catatan responsif, catatan state, dan peta fitur ke kebutuhan sistem (peta interaktif, marker status kapasitas, buffer KRB, jarak Haversine, layer switcher, monitoring AQI, popup detail posko, filter radius aman).
- Laporkan ringkas: yang selesai, asumsi, dan hal yang perlu keputusan.

**Asumsi yang dipakai (ubah bila perlu):** radius KRB resmi 5/10/20 km + zona udara 50 km terpisah; rute berupa tautan ke aplikasi peta, bukan perhitungan rute jalan di dalam sistem; mode gelap hanya untuk Command Center.
