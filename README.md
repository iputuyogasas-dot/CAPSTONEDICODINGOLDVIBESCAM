# Oldvibescam — Website Penyewaan Kamera

MVP Capstone Asah 2026 (tim A26-CS224): katalog kamera, rekomendasi, pemesanan per jam **anti double booking** (termasuk jeda 1 jam), dan dashboard owner/karyawan **real-time**. Semua waktu WIB.

| Folder | Isi |
|---|---|
| `backend/` | Node.js 22+ · Express 5 · Sequelize (MySQL 8) · Socket.IO · node-cron · Zod |
| `frontend/` | React 19 · Vite · Tailwind CSS 4 · React Router |
| `ai-service/` | Layanan AI tim AE: FastAPI + Random Forest rekomendasi, model intent, RAG, Gemini (asisten chat) |
| `data-science/` | Data tim DS: notebook pembersihan & data sintetis, kamus data (data mentah tidak di-commit) |
| `recommender/` | Contoh v2 lama (KNN), digantikan `ai-service/` |
| `DOCS/` | PRD, ERD, `tasks.json`, API, deploy, integrasi AI & DS, panduan pengguna, skrip demo, evaluasi rekomendasi |

## Menjalankan di komputer sendiri

Prasyarat: Node.js 22+, MySQL 8 (Laragon/XAMPP, atau `docker compose up -d`).

```bash
# 1. Database: buat oldvibescam_app & oldvibescam_test (docker-compose sudah membuatnya)
# 2. Backend
cd backend
cp .env.example .env          # isi DB_* sesuai MySQL kamu
npm install
npm run db:migrate
npm run demo:reset            # skema + data dasar + booking dummy relatif hari ini
npm run dev                   # http://localhost:4000

# 3. Frontend (terminal lain)
cd frontend
cp .env.example .env
npm install
npm run dev                   # http://localhost:5173 (API & socket diproxy ke :4000)
```

Fitur AI (opsional): jalankan `ai-service/` lalu isi `AI_SERVICE_URL` + `RECOMMENDER=ai` di `backend/.env`. Lihat [`DOCS/integrasi-ai-ds.md`](DOCS/integrasi-ai-ds.md).

Akun awal (ubah lewat `.env` sebelum seed): owner `owner@oldvibescam.test` / `owner12345`, karyawan `karyawan@oldvibescam.test` / `karyawan12345`.

## Perintah penting

| Lokasi | Perintah | Fungsi |
|---|---|---|
| backend | `npm test` | 148 test (unit + API + konkurensi + real-time + integrasi AI), dijalankan dengan `TZ=UTC` di DB `oldvibescam_test` |
| backend | `npm run lint` | ESLint |
| backend | `npm run db:migrate` / `db:rollback` / `db:status` | Migrasi |
| backend | `npm run db:seed` | Seed dasar (idempoten: 7 model, 9 paket, 8 unit, tag, skor, settings, 2 akun) |
| backend | `npm run demo:reset` | **Hapus semua data**, migrasi ulang, isi data demo + riwayat booking DS (`-- --no-ds` untuk melewati) |
| backend | `npm run demo:import-ds` | Impor riwayat booking sintetis tim DS tanpa menghapus data (dashboard Analitik) |
| backend | `npm run smoke` | Smoke test alur utama ke `BASE_URL` (lihat `DOCS/deploy.md`) |
| backend | `npm run eval:reco` | Evaluasi 10 skenario rekomendasi → `DOCS/evaluasi-rekomendasi.md` |
| backend | `npm run export:catalog` | Ekspor katalog ke `recommender/data/catalog.json` |
| frontend | `npm run build` / `npm run lint` | Build produksi / oxlint |
| ai-service | `uvicorn app.main:app --port 8000` / `pytest -q` | Layanan AI (Python 3.13) / 63 test |

## Keputusan teknis penting

- **ORM**: Sequelize dengan `timezone: '+07:00'` (bukan Prisma, yang selalu menyimpan UTC). Akses data lewat SQL eksplisit di `src/repositories`.
- **Waktu ke DB selalu lewat `toDbDateTime()`**: Sequelize meng-escape objek `Date` di raw query sebagai UTC. Semua test dijalankan dengan `TZ=UTC` untuk menjaga aturan ini.
- **Anti double booking**: booking menempel ke **unit**. Dalam satu transaksi: kunci baris unit (`SELECT … FOR UPDATE`) → cek bentrok + jeda (`start < end_lama + jeda AND end + jeda > start_lama`) → kunci counter kode booking → insert. Urutan kunci selalu unit → counter, jadi bebas deadlock; `withTransaction` tetap mengulang otomatis bila InnoDB melapor deadlock.
- **Kode booking** `OVC-YYYYMMDD-NNNN` dari tabel `booking_code_counters` (blokir: `BLK-…`).
- **Real-time**: event domain dikirim **setelah commit** (`emitAfterCommit`), lalu diteruskan Socket.IO ke room `admin` (JWT) dan ke publik tanpa data customer.
- **Satu instance backend** (cron & socket di proses yang sama).
- **AI lewat backend**: layanan AI hanya mengurutkan ulang kandidat yang sudah lolos filter keras (anggaran, paket, jadwal); `available_ids` untuk chat dihitung dari DB. AI mati → rekomendasi kembali ke v1.

Analisis, temuan, dan status setiap task: [`DOCS/tasks.json`](DOCS/tasks.json). Deploy: [`DOCS/deploy.md`](DOCS/deploy.md). API: [`DOCS/api.md`](DOCS/api.md).
