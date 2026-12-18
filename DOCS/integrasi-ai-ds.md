# Integrasi Data (DS) & Layanan AI (AE) ke Website — T-141 s.d. T-143

Versi 1 · 14 Des 2026 · Tim A26-CS224

Dokumen ini menjelaskan bagaimana hasil kerja tim DS (`data-science/`) dan tim AE (`ai-service/`) dipakai website, plus tanggapan tim FS atas **Kontrak API Layanan AI v1.0** (`ai-service/docs/kontrak_api.md`).

## 1. Struktur repo

| Folder | Pemilik | Isi | Dipakai website untuk |
|---|---|---|---|
| `data-science/` | DS (Aryoda) | Notebook pembersihan & data sintetis, kamus data | Spesifikasi kamera (cek silang seed), riwayat booking demo → dashboard **Analitik** |
| `ai-service/` | AE (Farhan) | FastAPI: Random Forest rekomendasi, model intent, RAG, Gemini | Engine rekomendasi `ai`, isi form dari kalimat, **asisten chat** |
| `recommender/` | FS | Contoh v2 (KNN) sebelum layanan AE ada | Tidak dipakai lagi secara default; disimpan sebagai pembanding |

> `data-science/data/raw/` (jawaban Google Form, berisi nama/HP/Instagram) **tidak di-commit** (`.gitignore`).

## 2. Alur

```
Browser ──▶ Backend /api ──▶ ai-service /api/v1/*
              │  (X-API-Key, available_ids dari DB, terjemahan id & harga)
              └─▶ MySQL (katalog, booking, ketersediaan)
```

Frontend **tidak pernah** memanggil `ai-service` langsung (checklist kontrak bagian 8 "Side Quest FS"):

- Kunci antar-server (`SERVICE_API_KEY` / `AI_SERVICE_API_KEY`) tidak sampai ke browser.
- `available_ids` dihitung backend dengan aturan bentrok + jeda 1 jam yang sama dengan booking.
- Hasil AI diterjemahkan ke `camera_model_id`, foto, dan **harga resmi website**; kamera nonaktif dibuang.

## 3. Endpoint website yang memakai AI

| Website | Layanan AI | Keterangan |
|---|---|---|
| `POST /api/recommendations` (bila `RECOMMENDER=ai`) | `POST /api/v1/recommend` | Backend tetap menyaring dulu (anggaran +10%, paket, tipe, video, jadwal). AI hanya **mengurutkan ulang** kandidat itu dan menulis alasan. Gagal/lambat → otomatis v1. |
| `POST /api/assistant/parse-need` | `POST /api/v1/parse-need` | Kalimat bebas → isian form rekomendasi (halaman `/rekomendasi`). |
| `POST /api/assistant/chat` | `POST /api/v1/chat` | Widget "Tanya asisten" di semua halaman publik. |
| `GET /api/assistant/status` | `GET /health` | Widget & isian otomatis disembunyikan bila `AI_SERVICE_URL` kosong. |

## 4. Pemetaan kontrak (`backend/src/domain/aiMapping.js`)

| Website | AI | Aturan |
|---|---|---|
| `purpose` | `acara` | wisuda→wisuda, acara-sekolah & kegiatan-kampus→acara_sekolah, konser→konser, travel→liburan, konten-vlog→konten, vintage & foto-instan→sehari_hari, tag baru→sehari_hari |
| `preferences.type` + `purpose` | `gaya` | instant / foto-instan→instan; digicam / vintage→vintage; lainnya→jernih |
| `preferences.beginner_friendly` | `pengalaman` | true→pemula, false→menengah |
| `duration` | `durasi` | 1×6 jam→6_jam; lainnya dibulatkan ke hari (1–3), >3 hari→3_hari |
| `budget` | `budget` | dijepit ke 10.000–5.000.000 |
| `camera_models.ml_camera_id` | `camera_id` | `cam-m10`, `cam-xa3`, `cam-ixus125`, `cam-ixus230`, `cam-w810`, `cam-instaxevo`, `cam-coolpix` (diisi seed; owner bisa ubah di Kelola Kamera) |

Arah sebaliknya (hasil parse-need / konteks chat → form) memakai pemetaan kebalikannya; field yang tidak disebut customer tetap `null` agar isian form tidak tertimpa.

**Durasi di chat:** kamera tanpa paket 6 jam (digicam, Instax) dihitung 24 jam, sama dengan aturan harga AE (kontrak bagian 5).

## 5. Tanggapan FS atas checklist kontrak v1.0 (bagian 8)

| Checklist | Status |
|---|---|
| Kolom `ml_camera_id` di tabel kamera | ✅ migrasi `011-add-ml-camera-id`, terisi lewat seed |
| `available_ids` dari jadwal, termasuk sewa 6 jam; M10 masuk bila 1 dari 2 unit kosong | ✅ `availableMlIds()` di `backend/src/services/ai.service.js` |
| Status memuat → berhasil → gagal + Coba lagi | ✅ widget chat & isian otomatis |
| `pesan` dari API ditampilkan apa adanya | ✅ (parse-need di luar konteks, balasan chat) |
| Kotak chat, indikator mengetik, `saran_balasan` sebagai tombol | ✅ |
| Kartu rekomendasi + "Sewa kamera ini" | ✅ membuka detail kamera dengan paket & jadwal terisi |
| `konteks` disimpan & dikirim ulang; tombol "Mulai baru" | ✅ disimpan di `sessionStorage` |
| Aksi `pilih_tanggal` (kalender) & `teruskan_ke_admin` (WhatsApp) | ✅ (tombol WA memakai `VITE_WA_NUMBER` / `VITE_IG_URL`) |
| `GET /health` saat halaman dibuka | ✅ lewat `/api/assistant/status` (cache 60 detik di backend) |
| Panggilan AI lewat backend FS | ✅ |
| Simpan riwayat percakapan + `model_version` ke DB | ⏳ belum (opsional) |
| Domain website dikirim ke AE untuk CORS | ⏳ tidak wajib: browser tidak memanggil AI langsung. Cukup set `SERVICE_API_KEY` di AE + `AI_SERVICE_API_KEY` di backend |

**Usulan tanggapan FS:** semua poin wajib sudah terpenuhi, jadi kontrak v1.0 siap disetujui dengan catatan di atas. Perwakilan FS mengisi tabel persetujuan di `ai-service/docs/kontrak_api.md` bagian 11.

## 6. Data DS di website

- **Katalog:** `CAM-01…CAM-07` di `data-science/data/processed/cameras.csv` berurutan sama dengan id kamera 1–7 di `backend/src/db/seed-data.js`. Harga & jumlah unit sama. Perbedaan yang masih perlu konfirmasi pemilik: model Nikon Coolpix (DS: belum pasti, spesifikasi tipikal CCD/720p; website & AE: Coolpix S6400).
- **Riwayat booking demo** (`backend/src/db/seeders/dsHistory.js`): `npm run demo:reset` (atau `npm run demo:import-ds`) mengimpor `data-science/data/synthetic/bookings.csv` + `booking_items.csv`:
  - hanya status `selesai`/`dibatalkan` dan tanpa `skenario_uji`, sebelum (hari ini − 7 hari) agar tidak menabrak booking demo;
  - satu item = satu booking per unit, kode `HIS-YYYYMMDD-NNNN`, nama dari `customers_dummy.csv` + "(dummy)";
  - jam ambil dari `jam_mulai` atau jam deterministik; digeser per 30 menit / pindah unit bila bentrok (termasuk jeda). Hasil uji: ±1.040 booking masuk, ±16 dilewati karena tidak muat, **0 tumpang-tindih**.
- **Dashboard Analitik** (owner, `/admin/analitik`, `GET /api/admin/dashboard/analytics?months=`): pendapatan & booking per bulan, kamera terlaris, hari ramai, paket, jarak pemesanan, rasio batal. Pola yang terlihat sama dengan temuan DS (Jumat–Sabtu ramai, ±80% sewa harian, jarak pesan beberapa hari).

## 7. Menjalankan bersama

```bash
# Terminal 1 — layanan AI (Python 3.13)
cd ai-service
python -m venv .venv && .venv\Scripts\activate      # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env                               # isi GEMINI_API_KEY (tanpa kunci tetap jalan: template/TF-IDF)
uvicorn app.main:app --port 8000

# Terminal 2 — backend (backend/.env)
#   AI_SERVICE_URL=http://127.0.0.1:8000
#   RECOMMENDER=ai
cd backend && npm run dev

# Terminal 3 — frontend
cd frontend && npm run dev
```

Atau dengan Docker: `docker compose --profile ai up -d` (MySQL + layanan AI di port 8000).

## 8. Yang masih menunggu

| Hal | Pemilik |
|---|---|
| Kunci Gemini di server AI (tanpa kunci: alasan & jawaban memakai template, RAG memakai TF-IDF) | AE |
| Deploy `ai-service` (Vercel/Railway) lalu isi `AI_SERVICE_URL` di backend production | AE + FS |
| Validasi label rekomendasi oleh pemilik (`customer_needs_validasi_pemilik.xlsx`, `template_label_pemilik.xlsx`) → latih ulang model | DS + AE + pemilik |
| Pertanyaan ke pemilik di `data-science/README.md` (stok IXUS, model Coolpix, kota) | DS |
