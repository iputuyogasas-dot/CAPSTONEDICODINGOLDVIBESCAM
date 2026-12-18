# PRD — Website Penyewaan Kamera Oldvibescam

> **Product Requirements Document (MVP Capstone Asah 2026)**
> Judul use case: *Pengembangan Website Penyewaan Kamera pada UMKM dengan Integrasi Dashboard Real-Time dan Sistem Rekomendasi Model Kamera*

| Item | Keterangan |
|---|---|
| UMKM | Oldvibescam (jasa penyewaan digicam & kamera mirrorless) |
| PIC UMKM | I Putu Yoga Sastrawan (Pemilik) |
| Tim | A26-CS224 |
| Anggota | Azryl Baiza Dian Pratama, Aryoda Kemal Wibisana, Farhan Aldan Khairian, I Putu Yoga Sastrawan, Jeremy Michael, Jona Surya Mapau |
| Durasi | 4 minggu (alur utama selesai paling lambat minggu ke-3) |
| Status use case | Sudah dikonfirmasi oleh UMKM |
| Versi PRD | v1.2 — semua pertanyaan ke owner sudah terjawab (5 Des 2026) |

**Keterangan label:**
- **[UMKM]** = fakta dari hasil wawancara/konfirmasi owner.
- **[Usulan Tim]** = asumsi atau keputusan teknis tim yang masih bisa diubah.

**Perubahan v1.1:** sewa berbasis **jam** (paket 6 jam & 24 jam), jeda 1 jam antar sewa, jam operasional 06.00–24.00, ada jaminan identitas, tanpa aksesori, dashboard dipakai owner & karyawan, data katalog 8 unit.

**Perubahan v1.2:** tanpa denda keterlambatan, paket boleh dikombinasi (mis. 24 + 6 jam), booking belum dibayar bertahan sampai **akhir hari H**, zona waktu **WIB**, unit/warna Canon M10 **ditentukan owner**, akun dashboard = 1 owner + 1 karyawan, Nikon Coolpix = **S6400**.

---

## 1. Ringkasan Produk

Oldvibescam saat ini menerima penyewaan kamera secara manual lewat WhatsApp, Instagram, dan TikTok. Pemilik harus mengecek jadwal setiap kali ada customer bertanya, dan **booking ganda (double booking) terjadi 4–5 kali per bulan** [UMKM].

Produk ini adalah **website penyewaan kamera** yang:
1. Menampilkan **katalog kamera** beserta spesifikasi, harga sewa per paket, dan ketersediaan.
2. Memberi **rekomendasi kamera** sesuai kebutuhan foto dan anggaran customer.
3. Menerima **pemesanan online per jam** dengan **pengecekan ketersediaan otomatis** (termasuk jeda 1 jam) sehingga bentrok jadwal tidak bisa terjadi.
4. Menyediakan **dashboard owner & karyawan** untuk memantau dan mengelola pemesanan, jadwal, dan ketersediaan kamera secara **real-time**.

---

## 2. Latar Belakang & Masalah

### 2.1 Proses saat ini [UMKM]
1. Customer chat WA/DM menanyakan ketersediaan kamera.
2. Owner mengecek jadwal secara manual setiap ada pertanyaan.
3. Owner mengonfirmasi ketersediaan, customer menunggu balasan.
4. Pembayaran via transfer (belum QRIS).
5. Saat pengambilan, customer menyerahkan jaminan identitas.

### 2.2 Masalah utama [UMKM]
- Sistem peminjaman belum terintegrasi (masih manual).
- Contoh kejadian: **booking ter-double**.
- Frekuensi: **4–5 kali per bulan**.
- Dampak: pengelolaan customer tidak efisien; customer menunggu lama untuk konfirmasi ketersediaan.

### 2.3 Masalah pendukung (sisi customer) [UMKM]
Target customer (pelajar SMA & mahasiswa) kesulitan memilih kamera yang cocok karena informasi spesifikasi, harga, dan ketersediaan kurang jelas.

---

## 3. Ketentuan Operasional & Data Katalog [UMKM]

### 3.1 Aturan sewa
| Aturan | Nilai |
|---|---|
| Satuan sewa | **Paket 6 jam** (khusus Canon M10 & Fujifilm X-A3) dan **paket 24 jam** (semua kamera) |
| Kombinasi paket | **Boleh** (contoh: 30 jam = 1 × 24 jam + 1 × 6 jam) |
| Jeda antar sewa pada unit yang sama | **1 jam** (kamera yang kembali bisa disewa lagi di hari yang sama setelah jeda) |
| Jam operasional pengambilan & pengembalian | **06.00 – 24.00 WIB** |
| Batas menunggu pembayaran | **Sampai akhir hari H pengambilan** (23.59 WIB) |
| Denda keterlambatan | **Tidak ada** |
| Jaminan | **Ada** (identitas, mis. KTP/kartu pelajar) diserahkan saat pengambilan |
| Aksesori | **Tidak ada** pilihan aksesori saat pemesanan |
| Pemilihan unit/warna Canon M10 | **Ditentukan owner**, customer tidak memilih warna |
| Pengguna dashboard | **1 owner + 1 karyawan** |
| Zona waktu | **WIB** (Asia/Jakarta, UTC+7) |

### 3.2 Inventaris & harga (8 unit)
| Model | Tipe [Usulan Tim] | Unit | 6 jam | 24 jam |
|---|---|---|---|---|
| Canon EOS M10 | Mirrorless | 2 (putih, hitam) | Rp50.000 | Rp90.000 |
| Fujifilm X-A3 | Mirrorless | 1 | Rp50.000 | Rp90.000 |
| Canon IXUS 125 HS | Digicam | 1 | – | Rp45.000 |
| Canon IXUS 230 HS | Digicam | 1 | – | Rp45.000 |
| Sony Cyber-shot DSC-W810 | Digicam | 1 | – | Rp40.000 |
| Fujifilm Instax Mini Evo | Kamera instan (hybrid) | 1 | – | Rp50.000 |
| Nikon Coolpix S6400 | Digicam | 1 | – | Rp45.000 |

> Karena 6 dari 7 model hanya punya **1 unit**, pencegahan bentrok adalah fitur paling kritis.

---

## 4. Tujuan & Indikator Keberhasilan

### 4.1 Tujuan produk
| ID | Tujuan |
|---|---|
| G1 | Menghilangkan double booking dengan pengecekan ketersediaan otomatis per jam, termasuk jeda 1 jam. |
| G2 | Customer bisa melihat ketersediaan kamera sendiri tanpa menunggu balasan owner. |
| G3 | Owner & karyawan bisa memantau dan mengelola seluruh pemesanan dari satu dashboard real-time. |
| G4 | Customer mendapat rekomendasi kamera sesuai kebutuhan dan anggaran. |

### 4.2 Indikator validasi selama capstone [UMKM]
- Alur utama berjalan: lihat katalog → dapat rekomendasi → pilih jadwal → ajukan pemesanan → owner/karyawan memantau di dashboard real-time.
- Saat demo, sistem terbukti:
  - menampilkan rekomendasi yang relevan,
  - memeriksa ketersediaan sesuai jadwal sewa,
  - **menolak pemesanan yang bentrok**,
  - memperbarui dashboard tanpa refresh manual.
- UMKM memberi penilaian: kemudahan penggunaan, kesesuaian fitur, efektivitas pengelolaan, saran perbaikan.

### 4.3 Target teknis yang bisa diukur saat demo [Usulan Tim]
| Metrik | Target |
|---|---|
| Double booking pada skenario uji (termasuk 2 request bersamaan & pelanggaran jeda 1 jam) | 0 kasus |
| Waktu customer mengecek ketersediaan 1 kamera | < 1 menit tanpa chat owner |
| Delay update dashboard setelah booking baru masuk | < 3 detik |
| Rekomendasi dinilai "relevan" oleh owner pada 10 skenario uji | ≥ 8 dari 10 |

> Indikator bisnis (efisiensi waktu, pengurangan kerja manual, dll.) **tidak diklaim tercapai** karena produk masih prototype.

---

## 5. Pengguna

| Persona | Deskripsi | Kebutuhan utama |
|---|---|---|
| **Owner** (pengguna utama MVP) | Pemilik Oldvibescam. | Melihat semua booking & jadwal, mencegah bentrok, mengelola kamera, harga, pengaturan, dan akun karyawan. |
| **Karyawan** (1 orang) | Membantu melayani pengambilan & pengembalian. | Melihat jadwal, mengonfirmasi booking, mencatat pengambilan, jaminan, dan pengembalian. |
| **Customer** | Pelajar SMA, mahasiswa, dan customer umum (acara sekolah, kampus, wisuda, konten). | Tahu kamera yang cocok, harga, spesifikasi, dan ketersediaan di jam yang diinginkan. |

### 5.1 Hak akses [Usulan Tim]
| Aksi | Owner | Karyawan |
|---|---|---|
| Lihat ringkasan, daftar booking, timeline | ✅ | ✅ |
| Konfirmasi / tolak / ubah status booking | ✅ | ✅ |
| Input booking manual (dari WA/IG) | ✅ | ✅ |
| Blokir unit (servis) | ✅ | ✅ |
| Tambah/ubah kamera, unit, harga | ✅ | ❌ |
| Ubah pengaturan (jeda, jam operasional, info rekening) | ✅ | ❌ |
| Kelola akun karyawan | ✅ | ❌ |

---

## 6. Scope MVP

### 6.1 Di dalam scope
| Modul | Prioritas |
|---|---|
| M1. Katalog & detail kamera | P0 (wajib) |
| M2. Cek ketersediaan & pemesanan online per jam (anti double booking) | P0 (wajib) |
| M3. Dashboard owner & karyawan real-time | P0 (wajib) |
| M4. Sistem rekomendasi kamera | P1 (wajib untuk demo, boleh versi sederhana dulu) |
| M5. Cek status pesanan oleh customer | P1 |
| M6. Deploy/hosting website untuk demo | P1 |

### 6.2 Di luar scope [UMKM]
- Integrasi pembayaran otomatis (QRIS/payment gateway) — pembayaran tetap transfer manual, owner/karyawan menandai lunas di dashboard.
- Chatbot WhatsApp/DM/Instagram.
- Keuangan & akuntansi (laporan laba, arus kas).
- Integrasi sistem eksternal (marketplace, inventaris pihak ketiga).
- Aplikasi mobile, promo/loyalitas, rekomendasi yang kompleks.
- Pemilihan aksesori (memang tidak ada di bisnis ini).
- Unggah foto/nomor identitas jaminan — hanya dicatat **jenis** jaminan saat pengambilan.
- Penggunaan data pribadi customer asli — semua pengujian memakai **data dummy**.

---

## 7. Alur Utama (Happy Path)

```
CUSTOMER                                    SISTEM                               OWNER / KARYAWAN
────────                                    ──────                               ────────────────
1. Buka website
2. Lihat katalog / isi form rekomendasi ──▶ Hitung skor & filter kamera tersedia
                                       ◀── Tampilkan top 3 rekomendasi + alasan
3. Pilih kamera, paket (6/24 jam),
   tanggal & jam ambil ─────────────────▶ Hitung jam kembali, cek jam operasional,
                                           cek bentrok + jeda 1 jam per unit
                                       ◀── Tampilkan tersedia / tidak + total harga
4. Isi data penyewa & ajukan pesanan ───▶ Kunci unit (transaksi), simpan booking
                                           status = MENUNGGU_PEMBAYARAN
                                       ◀── Kode booking, instruksi transfer,
                                           pengingat bawa jaminan identitas
                                           Kirim event real-time ─────────────▶ 5. Booking baru muncul di dashboard
                                                                                6. Cek transfer → "Konfirmasi"
                                           status = DIKONFIRMASI ◀──────────────
7. Cek status via kode booking ◀──────────
                                                                                8. Saat diambil: catat jaminan → "Sedang Disewa"
                                                                                9. Saat dikembalikan → "Selesai"
```

---

## 8. Kebutuhan Fungsional

### M1. Katalog & Detail Kamera (P0)
| ID | Kebutuhan |
|---|---|
| F1.1 | Halaman katalog menampilkan kartu kamera: foto, nama model, tipe, resolusi, **harga per paket** (mis. "6 jam Rp50rb · 24 jam Rp90rb"), label ketersediaan. |
| F1.2 | Filter: tipe kamera, rentang harga, dan **tanggal + jam ambil + paket** (hanya tampilkan yang tersedia). |
| F1.3 | Pencarian berdasarkan nama/merek. |
| F1.4 | Halaman detail: galeri foto, spesifikasi, daftar paket & harga, jadwal ketersediaan, tombol "Sewa". |
| F1.5 | Model dengan beberapa unit (Canon M10 putih/hitam) tampil sebagai **satu model**. Customer **tidak memilih warna**; unit ditentukan sistem/owner. |
| F1.6 | Perbandingan 2–3 kamera secara berdampingan. *(P2 — jika waktu cukup)* |

**Kriteria penerimaan:**
- Data katalog berasal dari database (dikelola owner), bukan hardcode.
- Paket 6 jam hanya muncul untuk model yang memilikinya.

### M2. Ketersediaan & Pemesanan Online (P0)
| ID | Kebutuhan |
|---|---|
| F2.1 | Customer memilih **durasi**, **tanggal**, dan **jam ambil** (pilihan per 30 menit). |
| F2.2 | Durasi disusun dari kombinasi paket: **jumlah paket 24 jam** (0–N) + **jumlah paket 6 jam** (0–N, hanya untuk Canon M10 & X-A3). Minimal 1 paket. Contoh: 6 jam, 24 jam, 30 jam (24+6), 48 jam (2×24), 54 jam (2×24+6). |
| F2.3 | Sistem menghitung **jam kembali** = jam ambil + total durasi, dan menampilkannya. |
| F2.4 | Jam ambil **dan** jam kembali wajib berada di jam operasional **06.00–24.00 WIB**. Slot yang melanggar tidak bisa dipilih (contoh: 6 jam mulai 20.00 → kembali 02.00, ditolak). |
| F2.5 | Total harga = (jumlah paket 24 jam × harga 24 jam) + (jumlah paket 6 jam × harga 6 jam). Contoh Canon M10 30 jam = Rp90.000 + Rp50.000 = **Rp140.000**. |
| F2.6 | Form pemesanan: nama, nomor WhatsApp, catatan. Data uji memakai dummy. Tidak ada pilihan aksesori. |
| F2.7 | Sistem **otomatis memilih unit** kosong; customer tidak memilih warna. Owner/karyawan bisa **memindahkan booking ke unit lain** dari model yang sama di dashboard (tetap dicek bentrok). |
| F2.8 | Sistem **menolak** pemesanan bila tidak ada unit kosong, dengan pesan jelas dan **saran jam terdekat yang tersedia** atau kamera lain. |
| F2.9 | Setelah berhasil: tampil **kode booking** (mis. `OVC-20261205-0012`), instruksi transfer, batas bayar, dan pengingat **membawa jaminan identitas** saat pengambilan. |
| F2.10 | Booking `MENUNGGU_PEMBAYARAN` yang belum dikonfirmasi hingga **akhir hari H pengambilan (23.59 WIB)** otomatis `KEDALUWARSA` dan slot dilepas. |

> **Catatan harga [Usulan Tim]:** 2 × paket 6 jam (Rp100.000) lebih mahal dari 1 × 24 jam (Rp90.000). Saat customer memilih kombinasi seperti ini, UI menampilkan saran "Paket 24 jam lebih hemat". Customer tetap boleh memilih.

**Aturan anti double booking:**

Setiap booking menyimpan `start_at` (jam ambil) dan `end_at` (jam kembali) dalam DATETIME. Booking baru **bentrok** dengan booking lain pada **unit yang sama** jika:

```
start_baru < end_lama + JEDA
AND
end_baru + JEDA > start_lama

JEDA = 1 jam (bisa diubah owner di pengaturan)
```

Contoh (1 unit Fujifilm X-A3):
| Booking lama | Booking baru | Hasil |
|---|---|---|
| 08.00–14.00 | 14.30–20.30 | ❌ Ditolak (belum lewat jeda 1 jam) |
| 08.00–14.00 | 15.00–21.00 | ✅ Diterima |
| 08.00–14.00 | 06.00–07.30 | ❌ Ditolak (kembali 07.30, butuh selesai ≤ 07.00) |
| 08.00 (hari 1)–08.00 (hari 2) | 10.00 (hari 2)–16.00 | ✅ Diterima |
| 08.00 (hari 1)–14.00 (hari 2) (24+6 jam) | 14.00 (hari 2)–20.00 | ❌ Ditolak (paling cepat 15.00) |

Ketentuan teknis [Usulan Tim]:
- Status yang **menahan unit**: `MENUNGGU_PEMBAYARAN`, `DIKONFIRMASI`, `SEDANG_DISEWA`, dan `BLOKIR` (servis).
- Pengecekan + penyimpanan dalam **satu transaksi database** dengan row lock (`SELECT ... FOR UPDATE` pada baris unit), supaya dua request bersamaan tidak sama-sama lolos.
- Validasi wajib di **backend**; frontend hanya membantu.
- Jika customer telat mengembalikan, karyawan bisa **memperpanjang `end_at`** dari dashboard; sistem memberi peringatan bila perpanjangan bentrok dengan booking berikutnya. **Tidak ada denda** yang dihitung [UMKM].

**Kriteria penerimaan:**
- Dua request bersamaan untuk unit terakhir di jam yang sama → tepat 1 berhasil, 1 ditolak.
- Semua contoh di tabel atas memberi hasil yang sama di sistem.

### M3. Dashboard Owner & Karyawan Real-Time (P0)
| ID | Kebutuhan |
|---|---|
| F3.1 | Login (email + password) dengan peran **owner** atau **karyawan** (hak akses di bagian 5.1). |
| F3.2 | **Ringkasan hari ini**: booking baru, menunggu pembayaran, jadwal ambil hari ini, jadwal kembali hari ini, unit tersedia sekarang, **unit terlambat kembali**, dan **booking belum dibayar yang sudah lewat jam ambil** (agar owner bisa segera menolak dan melepas slot). |
| F3.3 | **Daftar booking** dengan filter status & tanggal, pencarian kode booking/nama. |
| F3.4 | **Ubah status**: Konfirmasi (sudah bayar), Tolak, Tandai Diambil, Tandai Selesai, Batalkan. |
| F3.5 | Saat **Tandai Diambil**, karyawan memilih jenis jaminan yang diterima (KTP / kartu pelajar / KTM / lainnya) — tanpa nomor atau foto. |
| F3.6 | **Timeline jadwal per unit (8 baris) dengan skala jam 06.00–24.00**, tampilan harian & mingguan; blok jeda 1 jam ditampilkan berbeda warna. |
| F3.7 | **Kelola kamera (CRUD, owner)**: model, foto, spesifikasi, harga per paket, tag kebutuhan; tambah/nonaktifkan unit (termasuk warna). |
| F3.8 | **Booking manual** (pesanan dari WA/IG) — melalui aturan bentrok yang sama. |
| F3.9 | **Real-time**: booking baru dan perubahan status langsung muncul di semua dashboard yang terbuka (owner & karyawan), dengan notifikasi toast/suara. |
| F3.10 | **Akun karyawan**: di-seed 1 akun karyawan. Owner bisa reset password & menonaktifkan. Halaman tambah akun baru *(P2)*. |
| F3.13 | **Pindah unit**: owner/karyawan memindahkan booking ke unit lain dari model yang sama (mis. M10 putih ↔ hitam), dengan cek bentrok. |
| F3.11 | **Blokir unit** untuk rentang waktu tertentu (servis/pemakaian pribadi). *(P1)* |
| F3.12 | Log siapa mengubah status booking (owner/karyawan mana). |

**Kriteria penerimaan:**
- Booking dari customer muncul di dashboard owner **dan** karyawan < 3 detik.
- Karyawan tidak bisa mengakses halaman kelola kamera, harga, pengaturan, dan akun (403).

### M4. Sistem Rekomendasi Kamera (P1)
| ID | Kebutuhan |
|---|---|
| F4.1 | Form singkat: **kebutuhan/acara** (wisuda, acara sekolah, kegiatan kampus, konser, travel, konten/vlog, daily/vintage vibes, foto instan/cetak langsung), **anggaran**, **durasi** (6 jam / 24 jam / kombinasi), **jadwal** (opsional), **preferensi** (foto/video, mudah dipakai, tipe). |
| F4.2 | Tampilkan **top 3 kamera** yang tersedia, dengan alasan singkat ("Cocok untuk wisuda, kualitas foto lebih tajam, ada paket 6 jam Rp50rb"). |
| F4.3 | Dari hasil rekomendasi bisa langsung ke detail / pemesanan dengan paket & jadwal terisi. |
| F4.4 | Rekomendasi diakses via **API terpisah** dengan kontrak tetap, sehingga tim DS/AE bisa mengganti logika tanpa mengubah frontend. |

**Pendekatan bertahap [Usulan Tim]:**
1. **Versi 1 (minggu 2)** — *content-based scoring*:
   - Filter keras: total harga untuk durasi yang diminta ≤ anggaran (toleransi +10%), unit tersedia di jadwal, kombinasi paket didukung (paket 6 jam hanya M10 & X-A3).
   - Skor = bobot kecocokan tag kebutuhan × skor kamera per kebutuhan (skala 1–5, diisi bersama owner) + bobot kedekatan harga ke anggaran + bobot preferensi.
   - Contoh: "foto instan/cetak langsung" → Instax Mini Evo skor tinggi; "wisuda/kualitas terbaik" → M10/X-A3; "budget minim/vintage" → IXUS/W810/Coolpix.
2. **Versi 2 (minggu 3, opsional)** — model DS/AE (mis. similarity/KNN pada vektor fitur kamera, dilatih dari data sintetis kebutuhan customer) di-deploy sebagai service dan dipanggil lewat API yang sama. Karena katalog hanya 7 model, v1 sudah memadai untuk demo; v2 menjadi nilai tambah.

**Kontrak API rekomendasi:**
```http
POST /api/recommendations
{
  "purpose": "wisuda",
  "budget": 60000,
  "duration": { "qty_24h": 0, "qty_6h": 1 },
  "start_at": "2026-12-20T08:00:00+07:00",
  "preferences": { "type": "any", "needs_video": false, "beginner_friendly": true }
}
```
```json
{
  "results": [
    { "camera_model_id": 1, "name": "Canon EOS M10", "total_price": 50000,
      "score": 0.87, "available": true,
      "reasons": ["Cocok untuk foto wisuda", "Mudah digunakan pemula", "Sesuai anggaran"] }
  ]
}
```

**Kriteria penerimaan:**
- Tidak pernah merekomendasikan kamera yang tidak tersedia atau tidak punya paket yang diminta.
- Jika tidak ada hasil, tampilkan saran (ganti jam, ganti paket, atau naikkan budget).

### M5. Cek Status Pesanan (P1)
| ID | Kebutuhan |
|---|---|
| F5.1 | Customer memasukkan **kode booking + 4 digit akhir nomor WA** untuk melihat status, kamera, jam ambil & kembali, total harga, instruksi pembayaran, dan pengingat jaminan. |
| F5.2 | Status ikut terupdate real-time saat owner/karyawan mengubahnya. *(P2)* |

### M6. Hosting & Demo (P1)
| ID | Kebutuhan |
|---|---|
| F6.1 | Website dapat diakses publik melalui URL untuk demo ke UMKM. |
| F6.2 | Database demo berisi 7 model / 8 unit sesuai bagian 3.2, ditambah booking dummy. |

---

## 9. Status Booking

```
MENUNGGU_PEMBAYARAN ──(konfirmasi bayar)──▶ DIKONFIRMASI ──(diambil + jaminan)──▶ SEDANG_DISEWA ──(dikembalikan)──▶ SELESAI
        │                                          │                                    │
        ├──(tolak)──▶ DITOLAK                      └──(batal)──▶ DIBATALKAN              └── lewat end_at → tanda "TERLAMBAT" di dashboard
        └──(lewat akhir hari H)──▶ KEDALUWARSA
```

| Status | Menahan unit? |
|---|---|
| MENUNGGU_PEMBAYARAN | Ya (sampai akhir hari H pengambilan) |
| DIKONFIRMASI | Ya |
| SEDANG_DISEWA | Ya (sampai benar-benar dikembalikan) |
| SELESAI / DITOLAK / DIBATALKAN / KEDALUWARSA | Tidak |

---

## 10. Model Data [Usulan Tim]

Database: **MySQL**. Semua waktu memakai **WIB (Asia/Jakarta)** (lihat NF7).

```
users                 (owner & karyawan)
- id PK, name, email UNIQUE, password_hash,
  role ENUM('owner','staff'), is_active, created_at

camera_models
- id PK, name, brand, type ENUM('mirrorless','digicam','instant'),
  resolution_mp, sensor, video_capability, description,
  is_active, created_at, updated_at

camera_packages       (harga per paket)
- id PK, camera_model_id FK, code ENUM('6h','24h'),
  duration_hours, price, is_active
  UNIQUE (camera_model_id, code)

camera_images
- id PK, camera_model_id FK, url, is_primary

camera_units          (unit fisik — total 8)
- id PK, camera_model_id FK, unit_code UNIQUE, color NULL,
  status ENUM('active','maintenance','inactive')

purpose_tags
- id PK, name, slug

camera_purpose_scores
- camera_model_id FK, purpose_tag_id FK, score TINYINT(1–5)
  PK (camera_model_id, purpose_tag_id)

bookings
- id PK, booking_code UNIQUE, camera_unit_id FK,
  qty_24h INT, qty_6h INT,                -- kombinasi paket
  price_24h_snapshot, price_6h_snapshot,  -- harga saat dipesan
  customer_name, customer_phone, notes,
  start_at DATETIME, end_at DATETIME, total_price,
  status ENUM('MENUNGGU_PEMBAYARAN','DIKONFIRMASI','SEDANG_DISEWA',
              'SELESAI','DITOLAK','DIBATALKAN','KEDALUWARSA','BLOKIR'),
  source ENUM('web','manual'),
  expires_at DATETIME NULL,          -- = 23:59:59 WIB pada tanggal start_at (booking web)
  deposit_type ENUM('ktp','kartu_pelajar','ktm','lainnya') NULL,
  picked_up_at DATETIME NULL, returned_at DATETIME NULL,
  created_by FK users NULL, created_at, updated_at
  INDEX (camera_unit_id, start_at, end_at, status)

booking_status_logs
- id PK, booking_id FK, from_status, to_status,
  changed_by FK users NULL, changed_at

settings
- key PK, value
  (buffer_minutes=60, open_time=06:00, close_time=24:00,
   slot_interval_minutes=30, bank_info, timezone=Asia/Jakarta)
```

**Seed awal:** 7 `camera_models`, 9 `camera_packages` (M10 & X-A3 punya 6h + 24h, lainnya 24h), 8 `camera_units` (M10-PUTIH, M10-HITAM, XA3-01, IXUS125-01, IXUS230-01, W810-01, INSTAXEVO-01, COOLPIXS6400-01), 2 `users` (1 owner, 1 karyawan).

> Data customer di database demo **seluruhnya dummy**; nomor/foto identitas jaminan **tidak** disimpan.

---

## 11. Rancangan API (ringkas) [Usulan Tim]

**Publik (customer)**
| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/cameras?type=&max_price=&qty_24h=&qty_6h=&start_at=&q=` | Katalog + filter ketersediaan |
| GET | `/api/cameras/:id` | Detail kamera + paket |
| GET | `/api/cameras/:id/slots?date=2026-12-20&qty_24h=1&qty_6h=1` | Daftar jam ambil yang masih bisa dipilih |
| POST | `/api/recommendations` | Rekomendasi kamera |
| POST | `/api/bookings` | Ajukan pemesanan (cek jam operasional + bentrok + jeda) |
| GET | `/api/bookings/track?code=&phone_last4=` | Cek status pesanan |

**Dashboard (butuh token; 🔒 = owner saja)**
| Method | Endpoint | Fungsi |
|---|---|---|
| POST | `/api/auth/login` | Login owner/karyawan |
| GET | `/api/admin/dashboard/summary` | Ringkasan hari ini |
| GET | `/api/admin/bookings` | Daftar booking + filter |
| POST | `/api/admin/bookings` | Booking manual / blokir unit |
| PATCH | `/api/admin/bookings/:id/status` | Ubah status (+ jenis jaminan saat diambil) |
| PATCH | `/api/admin/bookings/:id/extend` | Perpanjang jam kembali (cek bentrok) |
| PATCH | `/api/admin/bookings/:id/unit` | Pindah ke unit lain dari model yang sama (cek bentrok) |
| GET | `/api/admin/schedule?from=&to=` | Data timeline per unit |
| CRUD 🔒 | `/api/admin/cameras`, `/api/admin/units`, `/api/admin/packages` | Kelola kamera, unit, harga |
| GET/PUT 🔒 | `/api/admin/settings` | Jeda, jam operasional, info rekening |
| PATCH 🔒 | `/api/admin/users/:id` | Reset password / nonaktifkan karyawan |

**Event real-time (WebSocket)**
| Event | Dipicu saat |
|---|---|
| `booking:created` | Booking baru (web/manual) |
| `booking:updated` | Status/jam booking berubah |
| `availability:changed` | Slot unit berubah (refresh katalog/slot customer) |

---

## 12. Arsitektur & Tech Stack [Usulan Tim]

```
[Browser Customer] ──────┐                       ┌─▶ [MySQL]
                         ├─▶ [Frontend SPA] ─▶ [Backend REST API + WebSocket]
[Browser Owner/Karyawan] ┘                       └─▶ [Recommendation Service (opsional, Python)]
```

| Lapisan | Pilihan usulan | Catatan |
|---|---|---|
| Frontend | React + Vite + Tailwind CSS | Timeline per jam: FullCalendar (resource timeline) / react-big-calendar |
| Backend | Node.js + Express | Validasi input (Zod/Joi), JWT + middleware role |
| ORM | Prisma atau Sequelize | Mendukung transaksi & raw query untuk lock |
| Database | MySQL 8 | Preferensi tim |
| Real-time | Socket.IO | Room `admin` untuk owner & karyawan |
| Tanggal/jam | dayjs + plugin timezone | Hitung jam kembali, jam operasional, jeda |
| Rekomendasi v1 | Modul di backend | Tidak butuh deploy terpisah |
| Rekomendasi v2 | Python FastAPI (DS/AE) | Dipanggil backend via HTTP, kontrak sama |
| Hosting | Frontend: Vercel/Netlify; Backend + MySQL: Railway/Render | Pilih yang mendukung WebSocket |
| Penjadwal | node-cron tiap 5 menit | Set `KEDALUWARSA` (lewat 23.59 WIB hari H) & tandai "terlambat" |

---

## 13. Kebutuhan Non-Fungsional

| ID | Kategori | Kebutuhan |
|---|---|---|
| NF1 | Konsistensi data | Tidak ada double booking atau pelanggaran jeda 1 jam, termasuk saat request bersamaan. |
| NF2 | Responsif | Halaman customer nyaman di HP (customer datang dari IG/TikTok/WA); dashboard nyaman di HP karyawan. |
| NF3 | Performa | Katalog tampil < 3 detik pada 4G; dashboard update < 3 detik. |
| NF4 | Keamanan | Password di-hash (bcrypt); JWT + cek role; validasi input; rate limit `POST /api/bookings` (mis. maks 3 booking aktif belum dibayar per nomor WA). |
| NF5 | Privasi | Tidak memakai data pribadi customer asli; tidak menyimpan nomor/foto identitas; cek status pakai kode + 4 digit WA. |
| NF6 | Kemudahan | Owner bisa menambah kamera/harga dan karyawan bisa memproses booking tanpa bantuan tim. |
| NF7 | Zona waktu | **WIB (Asia/Jakarta, UTC+7)** dipakai konsisten di frontend, backend, DB (`time_zone = '+07:00'`), dan server hosting. |

---

## 14. Rencana Kerja 4 Minggu [Usulan Tim]

| Minggu | Frontend & Backend (FS) | Data/ML (DS & AE) | Output akhir minggu |
|---|---|---|---|
| **1** | Setup repo, skema DB & migrasi, seed 7 model/8 unit/9 paket, API & UI katalog + detail, auth dasar dengan role, wireframe dashboard | Lengkapi spesifikasi 7 model (IG + situs resmi), tentukan tag kebutuhan & skor bersama owner, buat data sintetis kebutuhan customer | Katalog dengan data asli bisa dilihat |
| **2** | Logika slot per jam (jam operasional + jeda 1 jam), API & UI pemesanan, uji konkurensi, daftar booking & ubah status, cek status pesanan | Rekomendasi v1 + endpoint `/api/recommendations`, UI form rekomendasi | Customer bisa memesan; bentrok & pelanggaran jeda tertolak |
| **3** | Dashboard real-time, timeline per unit per jam, CRUD kamera/paket/unit, kelola karyawan, booking manual, perpanjangan, auto-expire, **deploy** | Rekomendasi v2 (opsional), evaluasi 10 skenario relevansi, angka ringkasan di dashboard | **Alur utama end-to-end jalan di URL publik** |
| **4** | Bug fixing, uji pengguna (owner + karyawan), polish UI | Penyesuaian bobot dari feedback owner | Demo ke UMKM, feedback, perbaikan, dokumentasi & panduan |

---

## 15. Rencana Pengujian

| Skenario | Hasil yang diharapkan |
|---|---|
| Pesan X-A3 paket 6 jam, 08.00 di hari kosong | Berhasil, kembali 14.00, `MENUNGGU_PEMBAYARAN`, muncul di dashboard < 3 dtk |
| Pesan X-A3 mulai 14.30 di hari yang sama | Ditolak (jeda 1 jam), sistem menyarankan 15.00 |
| Pesan X-A3 mulai 15.00 di hari yang sama | Berhasil |
| Paket 6 jam mulai 19.00 (kembali 01.00) | Ditolak (di luar jam operasional) |
| Paket 24 jam mulai 05.00 | Ditolak (sebelum 06.00) |
| Canon M10, 2 customer pesan jam sama | Keduanya berhasil, dapat unit berbeda (putih & hitam) |
| Canon M10, customer ke-3 pesan jam sama | Ditolak |
| Canon M10 kombinasi 24 + 6 jam mulai 08.00 | Berhasil, kembali 14.00 hari berikutnya, total Rp140.000 |
| IXUS 125 HS 2 × 24 jam | Berhasil, total Rp90.000 |
| Owner memindahkan booking M10 dari unit putih ke hitam yang sedang terpakai | Ditolak |
| Unit terakhir, 2 request **bersamaan** | Tepat 1 berhasil |
| Paket 6 jam untuk IXUS 125 HS | Tidak tersedia di UI; API menolak |
| Booking belum dibayar, jam ambil sudah lewat tapi belum 23.59 | Masih `MENUNGGU_PEMBAYARAN`, muncul di peringatan dashboard |
| Booking belum dibayar sampai lewat 23.59 WIB hari H | `KEDALUWARSA`, slot kembali tersedia |
| Perpanjangan jam kembali yang menabrak booking berikutnya | Ditolak dengan peringatan |
| Karyawan membuka halaman kelola harga | 403 |
| Rekomendasi "foto instan" budget 50rb | Instax Mini Evo di peringkat atas |
| Endpoint dashboard tanpa token | 401 |

**Uji bersama UMKM (minggu 4):** owner menambah kamera/harga; karyawan menerima booking dari HP lain, mengonfirmasi, mencatat jaminan saat pengambilan, menandai selesai; keduanya melihat timeline yang sama ter-update. Lalu UMKM mengisi form penilaian.

---

## 16. Risiko & Mitigasi

| Risiko | Mitigasi |
|---|---|
| Booking belum dibayar menahan slot sampai akhir hari H (bisa dipakai iseng), padahal 6 dari 7 model hanya 1 unit | Batasi booking belum dibayar per nomor WA; peringatan "belum bayar & lewat jam ambil" di dashboard; owner/karyawan bisa menolak kapan saja |
| Customer telat mengembalikan → booking berikutnya terganggu (tanpa denda, tidak ada efek jera) | Tanda "TERLAMBAT" di dashboard + fitur perpanjang dengan cek bentrok + pindah unit (khusus M10); jeda 1 jam sebagai penyangga |
| Kesalahan zona waktu/jam | WIB di semua lapisan; uji khusus batas 06.00, 24.00, dan 23.59 (kedaluwarsa) |
| Data spesifikasi kamera belum lengkap | Lengkapi dari Instagram Oldvibescam & situs resmi produsen |
| Integrasi model ML terlambat | Rekomendasi v1 berbasis aturan cukup untuk demo |
| Real-time/hosting WebSocket bermasalah | Hosting yang mendukung WebSocket; fallback polling 5 detik |
| Scope melebar (chatbot, QRIS) | Patuh pada daftar "di luar scope" |

---

## 17. Status Pertanyaan ke Owner

Semua pertanyaan dari v1.0–v1.1 **sudah terjawab** dan dimasukkan ke bagian 3.

Asumsi tim yang masih tersisa (boleh dikonfirmasi saat demo, tidak menghambat pengembangan):
1. Pilihan jam ambil per **30 menit**.
2. Batas **booking belum dibayar per nomor WA** (usulan: maksimal 3).
3. Kombinasi **beberapa paket 6 jam** (mis. 2 × 6 jam) tetap diizinkan, dengan saran paket 24 jam yang lebih hemat.
4. Hak akses karyawan sesuai tabel di bagian 5.1.

---

## 18. Pengembangan Lanjutan (setelah capstone)

- Pembayaran QRIS / payment gateway (konfirmasi pembayaran otomatis).
- Chatbot WhatsApp/Instagram yang terhubung ke data ketersediaan.
- Akun customer, riwayat sewa, dan rekomendasi berbasis riwayat.
- Laporan pendapatan & utilisasi kamera.
- Uji keamanan, performa, dan kesiapan operasional sebelum dipakai penuh.

> Hasil capstone adalah prototype/MVP untuk demonstrasi dan validasi. Penggunaan operasional memerlukan evaluasi dan pengembangan lebih lanjut.
