# Panduan Deploy — Oldvibescam (T-117 s.d. T-121)

Target: website bisa dibuka publik lewat URL untuk demo ke UMKM (PRD F6.1), dengan real-time (WebSocket), cron, dan zona waktu WIB.

## Pilihan hosting

| Opsi | Isi | Catatan |
|---|---|---|
| **Jagoan Hosting (cPanel)** | 1 aplikasi "Setup Node.js App" + MySQL cPanel | Panduan terpisah: [`deploy-jagoan.md`](deploy-jagoan.md). Paket: `node deploy/build-cpanel.mjs`. |
| **A. Railway (disarankan)** | 1 service dari `Dockerfile` + plugin **MySQL** | Satu URL untuk frontend + API + WebSocket. Tidak ada urusan CORS. |
| B. Terpisah | Frontend di Vercel/Netlify + backend & MySQL di Railway | Perlu atur `CORS_ORIGIN` dan `VITE_API_URL`. |

> Render tidak menyediakan MySQL terkelola (hanya Postgres), jadi opsi A memakai Railway.
> Backend **harus 1 instance** (`numReplicas: 1` di `railway.json`): cron & Socket.IO berjalan di proses yang sama.

## Opsi A — Railway, satu layanan

1. Buat project baru di Railway → **Deploy from GitHub repo** (repo ini). Railway membaca `railway.json` dan `Dockerfile` di root.
2. Tambahkan **MySQL** ke project (New → Database → MySQL).
3. Atur variabel di service aplikasi:

   | Variabel | Nilai |
   |---|---|
   | `DB_HOST` | `${{MySQL.MYSQLHOST}}` |
   | `DB_PORT` | `${{MySQL.MYSQLPORT}}` |
   | `DB_NAME` | `${{MySQL.MYSQLDATABASE}}` |
   | `DB_USER` | `${{MySQL.MYSQLUSER}}` |
   | `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |
   | `JWT_SECRET` | string acak ≥ 32 karakter (wajib; server menolak start tanpa ini) |
   | `CORS_ORIGIN` | URL publik service, mis. `https://oldvibescam.up.railway.app` |
   | `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD` | akun owner awal |
   | `SEED_STAFF_EMAIL`, `SEED_STAFF_PASSWORD` | akun karyawan awal |

   Sudah diatur oleh `Dockerfile`: `NODE_ENV=production`, `TZ=Asia/Jakarta`, `SERVE_FRONTEND=true`, `PORT=4000`.
4. Di Settings → Networking, **Generate Domain** (port 4000).
5. Deploy. Saat start, container menjalankan `npm run start:prod` = migrasi + seed dasar (idempoten) + server.
6. Zona waktu: koneksi DB selalu memakai `SET time_zone = '+07:00'` dari aplikasi, jadi tidak perlu mengubah setelan server MySQL. Cek di `GET /api/health` → `db.time_zone` harus `+07:00`.
7. **Foto upload**: folder `uploads/` di container tidak permanen. Tambahkan Volume Railway yang di-mount ke `/app/backend/uploads` agar foto yang diunggah owner tidak hilang saat redeploy.

### Data demo (opsional)

Dari Railway shell / `railway run`:

```bash
ALLOW_DEMO_RESET=true npm run demo:reset   # HAPUS semua data lalu isi booking dummy relatif hari ini
```

Jangan jalankan di database yang sudah berisi pesanan sungguhan.

Riwayat booking sintetis tim DS (untuk dashboard **Analitik**) ikut diimpor oleh `demo:reset`; CSV-nya sudah masuk image Docker. Tanpa menghapus data: `ALLOW_DEMO_RESET=true npm run demo:import-ds`.

## Layanan AI tim AE (opsional, T-141)

`ai-service/` di-deploy terpisah (Python). Panduan lengkap dari AE: `ai-service/docs/deploy.md` (Vercel) — atau Railway dari `ai-service/Dockerfile` (port `7860`).

1. Di layanan AI: `GEMINI_API_KEY`, `LLM_PROVIDER=gemini`, dan **`SERVICE_API_KEY`** (string acak) agar hanya backend yang bisa memanggil.
2. Di backend: `AI_SERVICE_URL=https://<domain-ai>`, `AI_SERVICE_API_KEY=<sama dengan SERVICE_API_KEY>`, `RECOMMENDER=ai`.
3. Cek: `GET /api/assistant/status` → `enabled: true, ok: true`. Widget "Tanya asisten" muncul di website.

Browser tidak memanggil layanan AI langsung, jadi CORS di layanan AI tidak perlu dibuka. Bila layanan AI mati, rekomendasi otomatis kembali ke v1 dan widget chat menampilkan pesan "coba lagi".

## Opsi B — frontend terpisah (Vercel/Netlify)

- Backend: seperti opsi A tetapi tanpa `SERVE_FRONTEND` (set `SERVE_FRONTEND=false`) dan `CORS_ORIGIN=https://<domain-frontend>`.
- Frontend: root directory `frontend`, build `npm run build`, output `dist`, env `VITE_API_URL=https://<domain-backend>/api`.
  SPA rewrite sudah disiapkan: `frontend/vercel.json` (Vercel) dan `frontend/public/_redirects` (Netlify).
- Foto upload (`/uploads/...`) otomatis diarahkan ke domain backend oleh `assetUrl()`.

## Smoke test setelah deploy (T-121)

```bash
cd backend
BASE_URL=https://<domain> STAFF_EMAIL=<email karyawan> STAFF_PASSWORD=<password> npm run smoke
```

12 langkah: health (DB + WIB) → halaman SPA → katalog → rekomendasi → slot → login karyawan → socket dashboard → pesan + event real-time < 3 dtk → tolak double booking → konfirmasi → cek status → batalkan booking uji.

Sudah diverifikasi lokal dalam mode production (`NODE_ENV=production`, `SERVE_FRONTEND=true`): 12/12 lulus, event real-time 45 ms, tanpa error CSP di browser.

## Checklist keamanan production (T-120)

- [x] `JWT_SECRET` wajib (server berhenti bila kosong)
- [x] Stack trace tidak dikirim ke klien di production
- [x] Helmet + CSP (WebSocket same-origin & foto https diizinkan)
- [x] CORS hanya `CORS_ORIGIN`
- [x] `trust proxy` aktif di production agar rate limit membaca IP asli
- [x] Rate limit: pemesanan, cek status, login
- [x] HTTPS: disediakan otomatis oleh Railway / Vercel
- [ ] Ganti password akun seed setelah login pertama (menu Akun)

## Catatan penting saat menjalankan di Windows (Git Bash)

Git Bash mengubah argumen yang diawali `/` menjadi path Windows, mis. `VITE_API_URL=/api` → `C:/Program Files/Git/api`.
Untuk build lokal, cukup pakai nilai dari `frontend/.env` (`npm run build`) atau jalankan dengan `MSYS_NO_PATHCONV=1`.
`frontend/src/lib/api.js` juga mengabaikan nilai yang bukan `/…` atau `http(s)://…`.
