# Deploy ke Jagoan Hosting (cPanel "Setup Node.js App")

Website, API, real-time, dan cron berjalan sebagai **satu aplikasi Node.js** di cPanel, dengan database **MySQL cPanel**.
Bagian lain tetap di tempatnya sekarang (gratis dan sudah online):

| Bagian | Tempat |
|---|---|
| Website + backend (folder `frontend/` + `backend/`) | **Jagoan Hosting**, panduan ini |
| Database | MySQL di cPanel Jagoan |
| Layanan AI (Python, `ai-service/`) | Vercel: `https://oldvibescam-ai.vercel.app` (dikelola tim AE) |
| Dasbor DS (Streamlit, `oldvibescam-dashboard/`) | Streamlit Cloud: `https://oldvibescamdashboard.streamlit.app` |

---

## 1. Buat paket di komputer

```bash
node deploy/build-cpanel.mjs
```

Hasilnya `deploy/dist/oldvibescam-cpanel.zip` (±1 MB). Isinya:

```
oldvibescam/
├── backend/          ← Application root di cPanel (startup file: app.cjs)
├── frontend/dist/    ← website hasil build
└── data-science/data/synthetic/   ← data dummy untuk demo Analitik (opsional)
```

`node_modules`, `.env`, dan foto upload lokal **tidak** ikut.

## 2. Domain & SSL

cPanel → **Domains**: pastikan domain/subdomain yang dipakai sudah ada. Lalu cPanel → **SSL/TLS Status** → *Run AutoSSL*,
supaya website bisa dibuka lewat `https://`. Real-time dan login membutuhkan HTTPS.

## 3. Database MySQL

cPanel → **MySQL® Databases**:

1. *Create New Database*, misalnya `oldvibescam`. Nama lengkapnya jadi `akuncpanel_oldvibescam`.
2. *Add New User*, misalnya `ovc`, dengan password kuat. Nama lengkapnya jadi `akuncpanel_ovc`.
3. *Add User To Database*: pilih user dan database tadi, centang **ALL PRIVILEGES**.

Catat ketiga nilai itu untuk `.env`. Tabel dibuat otomatis saat aplikasi pertama kali start.

## 4. Upload file

cPanel → **File Manager** → folder home (`/home/akuncpanel`, **bukan** `public_html`):

1. **Upload** `oldvibescam-cpanel.zip`.
2. Klik kanan → **Extract**. Hasilnya folder `/home/akuncpanel/oldvibescam/`.
3. Hapus file zip-nya.

> Jangan taruh di `public_html`, supaya file `.env` (berisi password) tidak bisa diakses dari browser.

## 5. Isi `.env`

Di File Manager buka `oldvibescam/backend/`, salin `.env.cpanel.example` menjadi **`.env`**, lalu *Edit* dan isi semua `<...>`:

| Variabel | Isi |
|---|---|
| `CORS_ORIGIN` | `https://domain-anda` (tanpa `/` di akhir) |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | dari langkah 3 |
| `JWT_SECRET` | string acak ≥ 32 karakter. Buat di komputer: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `SEED_OWNER_*`, `SEED_STAFF_*` | email & password akun owner/karyawan. **Jangan** pakai password contoh |

`DB_HOST=localhost` biasanya sudah benar di cPanel.

## 6. Buat aplikasi Node.js

cPanel → **Setup Node.js App** → **Create Application**:

| Isian | Nilai |
|---|---|
| Node.js version | versi tertinggi yang tersedia, **minimal 20** (disarankan 22) |
| Application mode | **Production** |
| Application root | `oldvibescam/backend` |
| Application URL | domain Anda |
| Application startup file | **`app.cjs`** |

Klik **Create**, lalu:

1. Di bagian *Environment variables*, tambahkan `NODE_ENV` = `production` (supaya dependensi dev tidak ikut diinstal). Klik **Save**.
2. Klik **Run NPM Install** dan tunggu sampai selesai (±1–3 menit).
3. Klik **Restart**.

Saat start, `app.cjs` menjalankan migrasi database + seed dasar (aman diulang), lalu menyalakan server.

## 7. Cek

- `https://domain-anda/api/health` → `"status":"ok"` dan `"time_zone":"+07:00"`
- `https://domain-anda`: website tampil dengan logo dan foto kamera
- `https://domain-anda/admin/login`: masuk dengan akun owner dari `.env`
- `https://domain-anda/api/assistant/status` → `"enabled":true,"ok":true` (asisten AI tersambung ke Vercel)

Uji lengkap dari komputer (12 langkah: booking, real-time, anti double booking):

```bash
cd backend
BASE_URL=https://domain-anda STAFF_EMAIL=<email karyawan> STAFF_PASSWORD=<password> npm run smoke
```

## 8. Cron Job agar aplikasi tidak tidur

cPanel mematikan aplikasi Node yang lama tidak dikunjungi. Kalau aplikasi mati, **auto-expire booking** dan
**deteksi terlambat** (jalan tiap 5 menit) ikut berhenti. Pasang pengunjung otomatis:

cPanel → **Cron Jobs** → *Add New Cron Job* → Common Settings: **Once Per Five Minutes** (`*/5 * * * *`), Command:

```
curl -fsS https://domain-anda/api/health > /dev/null 2>&1
```

## 9. Setelah online

1. Admin → **Pengaturan**: isi lagi nomor WhatsApp, rekening, dan **lokasi penyewaan** (alamat + link Google Maps).
   Database production masih baru, jadi isian dari komputer lokal tidak ikut.
2. Admin → **Akun**: pastikan akun owner/karyawan benar.
3. Foto kamera bawaan sudah ada. Foto yang diunggah owner disimpan di `oldvibescam/backend/uploads/`.

### Data demo untuk dashboard Analitik (opsional)

Isi riwayat booking dummy tim DS **tanpa menghapus** data lain:
Setup Node.js App → aplikasi → tambahkan env `ALLOW_DEMO_RESET` = `true` → Save → *Run JS script* → pilih
`demo:import-ds` → setelah selesai **hapus lagi** env `ALLOW_DEMO_RESET` → Save → Restart.

Jangan pakai `demo:reset` kalau sudah ada pesanan sungguhan, karena script itu menghapus semua booking.

## 10. Update versi baru

1. Di komputer: `node deploy/build-cpanel.mjs`.
2. Upload zip ke folder home → Extract → pilih **timpa** (overwrite). `.env` dan foto upload tidak ikut di zip, jadi aman.
3. Kalau `backend/package.json` berubah: **Run NPM Install**. Lalu **Restart**.

## Kalau ada masalah

Log aplikasi ada di **`oldvibescam/backend/stderr.log`** (atau lewat tombol log di Setup Node.js App).

| Gejala | Penyebab & solusi |
|---|---|
| `Environment variable JWT_SECRET wajib diisi` | `.env` belum dibuat/diisi di `oldvibescam/backend/` |
| `Access denied for user` / `ER_DBACCESS_DENIED` | user DB belum ditambahkan ke database (langkah 3.3) atau password salah |
| `ERR_REQUIRE_ESM` / `Cannot use import statement` | startup file salah. Harus `app.cjs`, bukan `src/server.js` |
| Website 404 tapi `/api/health` OK | folder `oldvibescam/frontend/dist` tidak ada. Cek hasil extract |
| Login gagal "CORS" / socket tidak tersambung | `CORS_ORIGIN` harus persis `https://domain-anda` |
| Real-time agak lambat | wajar kalau WebSocket tidak didukung server; Socket.IO otomatis memakai *polling* |
| Booking belum dibayar tidak kedaluwarsa | Cron Job langkah 8 belum dipasang |

## Catatan keamanan

- Ganti semua password contoh (`SEED_*`, `DB_PASSWORD`, `JWT_SECRET`) sebelum dibagikan ke publik.
- **Layanan AI di Vercel saat ini bisa dipanggil siapa saja tanpa kunci**, sehingga kuota Gemini bisa disalahgunakan.
  Minta tim AE mengisi `SERVICE_API_KEY` di Vercel, lalu isi nilai yang sama di `AI_SERVICE_API_KEY` pada `.env` ini dan Restart.
- Perubahan kode asisten chat (`ai-service/`) dan dasbor DS baru terlihat online setelah tim AE/DS men-deploy ulang
  di Vercel/Streamlit. Upload ke Jagoan **tidak** memperbarui keduanya.
