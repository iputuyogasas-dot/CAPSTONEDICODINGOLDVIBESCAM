# Dokumentasi API — Oldvibescam (T-132)

Base URL: `/api` (dev: `http://localhost:4000/api`). Semua JSON, semua waktu **WIB (Asia/Jakarta, +07:00)**.

- Input waktu: ISO 8601. Tanpa offset dianggap WIB (`2027-01-10T08:00` = `2027-01-10T08:00:00+07:00`).
- Output waktu: selalu dengan offset, mis. `2027-01-10T08:00:00+07:00`.
- Uang: rupiah, bilangan bulat.

## Format error

```json
{ "error": { "code": "SLOT_UNAVAILABLE", "message": "Pesan untuk pengguna", "details": null } }
```

| HTTP | Kapan | Contoh `code` |
|---|---|---|
| 400 | JSON rusak | `INVALID_JSON` |
| 401 | Tanpa token / token tidak berlaku / login salah | `UNAUTHORIZED`, `INVALID_TOKEN`, `INVALID_CREDENTIALS`, `ACCOUNT_INACTIVE` |
| 403 | Karyawan membuka fitur owner | `FORBIDDEN` |
| 404 | Data tidak ada | `CAMERA_NOT_FOUND`, `BOOKING_NOT_FOUND`, `ROUTE_NOT_FOUND` |
| 409 | Bentrok jadwal / transisi status tidak valid | `SLOT_UNAVAILABLE`, `INVALID_TRANSITION`, `EXTEND_CONFLICT`, `MOVE_CONFLICT`, `BLOCK_CONFLICT`, `UNIT_HAS_BOOKINGS`, `EMAIL_TAKEN` |
| 422 | Validasi | `VALIDATION_ERROR` (details = daftar `{field, message}`), `PICKUP_OUTSIDE_HOURS`, `RETURN_OUTSIDE_HOURS`, `INVALID_SLOT`, `PICKUP_IN_PAST`, `NO_PACKAGE`, `PACKAGE_6H_UNAVAILABLE`, `DURATION_TOO_LONG`, `UNIT_MODEL_MISMATCH` |
| 429 | Rate limit / batas booking belum dibayar | `TOO_MANY_REQUESTS`, `UNPAID_LIMIT` |

Rate limit per IP (15 menit): `POST /bookings` 10, `GET /bookings/track` 30, `POST /auth/login` 20, `POST /assistant/*` 60.

---

## Publik (customer)

### `GET /health`
Status server, koneksi DB, dan zona waktu sesi DB (`db.time_zone` harus `+07:00`). 503 bila DB tidak terhubung.

### `GET /meta`
Jam operasional, interval slot, info rekening, dan daftar tag kebutuhan.
```json
{ "settings": { "open_time": "06:00", "close_time": "24:00", "slot_interval_minutes": 30, "buffer_minutes": 60, "max_duration_hours": 168, "bank_info": "…", "timezone": "Asia/Jakarta" },
  "purpose_tags": [{ "id": 1, "name": "Wisuda", "slug": "wisuda" }] }
```

### `GET /cameras` — katalog (F1.1–F1.3)
Query (semua opsional): `type` (`mirrorless|digicam|instant`), `q`, `min_price`, `max_price`, `qty_24h`, `qty_6h`, `start_at`, `include_unavailable`.

- Bila `qty_24h`/`qty_6h` diisi: model tanpa paket tersebut tidak tampil, `total_price` dihitung, filter harga membandingkan total (A-08).
- Bila juga `start_at`: hanya model yang punya unit kosong (termasuk jeda) — `availability_scope: "schedule"`.
- Tanpa jadwal: `available` = bisa diambil sekarang (`availability_scope: "now"`).

```json
{ "items": [{ "id": 1, "name": "Canon EOS M10", "type": "mirrorless", "resolution_mp": 18, "image_url": "/images/…",
              "packages": [{ "code": "6h", "duration_hours": 6, "price": 50000 }, { "code": "24h", "duration_hours": 24, "price": 90000 }],
              "total_price": null, "available": true, "free_units": 2, "total_units": 2, "availability_scope": "now" }],
  "schedule": null }
```

### `GET /cameras/:id` — detail (F1.4, F1.5)
Spesifikasi, galeri, paket, `total_units` (tanpa kode/warna unit), `good_for` (tag dengan skor ≥ 4).

Respons detail juga berisi `sample_photos` (maks 12 hasil foto customer yang ditampilkan: `id, url, caption, credit`) dan `sample_photos_total`.

### `GET /sample-photos?camera_model_id=&limit=&offset=` — galeri hasil foto customer (T-137)
Hanya foto `is_published` dari kamera aktif. `limit` maks 60 (default 24).
```json
{ "items": [{ "id": 3, "camera_model_id": 2, "model_name": "Fujifilm X-A3", "url": "/uploads/samples/….jpg",
              "caption": "Wisuda", "credit": "@akun", "is_published": true, "sort_order": 0, "created_at": "…" }],
  "total": 8, "limit": 24, "offset": 0,
  "cameras": [{ "camera_model_id": 2, "name": "Fujifilm X-A3", "count": 8 }] }
```

### `GET /cameras/:id/slots?date=YYYY-MM-DD&qty_24h=&qty_6h=` — jam ambil (F2.1–F2.4)
```json
{ "date": "2027-01-10", "duration_hours": 6, "total_units": 1,
  "slots": [{ "time": "08:00", "start_at": "…", "end_at": "…", "available": false, "reason": "booked", "free_units": 0 }] }
```
`reason`: `null` (tersedia), `booked` (bentrok/jeda), `outside_hours` (jam kembali di luar jam operasional), `past`.

### `POST /bookings` — ajukan pesanan (F2.1–F2.10)
```json
{ "camera_model_id": 2, "qty_24h": 0, "qty_6h": 1, "start_at": "2027-01-10T08:00:00+07:00",
  "customer_name": "Budi", "customer_phone": "0812xxxxxxxx", "notes": null }
```
201:
```json
{ "booking": { "booking_code": "OVC-20261205-0001", "status": "MENUNGGU_PEMBAYARAN", "camera": { "id": 2, "name": "Fujifilm X-A3" },
               "start_at": "…08:00…", "end_at": "…14:00…", "total_price": 50000, "expires_at": "…23:59:59+07:00",
               "customer_phone_masked": "0812****0001", "payment_instructions": "…", "deposit_reminder": "…",
               "cheaper_alternative": null } }
```
409 `SLOT_UNAVAILABLE` — `details`: `suggested_slots` (maks 3 jam terdekat, sampai 7 hari ke depan) dan `alternative_models` (model lain yang kosong di jam itu).
Urutan validasi: paket → jam operasional & slot → batas belum bayar per nomor WA → alokasi unit dalam transaksi (`SELECT … FOR UPDATE`).

### `GET /bookings/track?code=&phone_last4=` — cek status (F5.1)
Kode salah dan 4 digit salah menghasilkan 404 yang **sama persis** (A-10). Nomor WA hanya dikembalikan tersamar.

### `POST /recommendations` — rekomendasi (F4.1–F4.4)
Kontrak sama dengan PRD M4. Tambahan respons: `engine` (`v1`/`v2`/`ai`), `ai` (`{model_version, explanation}` bila engine `ai`), `purpose`, `duration`, `suggestions` (bila `results` kosong: `budget`, `package`, `schedule`, `type`, `video`). `?debug=1` menampilkan komponen skor.
Dengan `RECOMMENDER=ai`, hasil diurutkan layanan AI tim AE dan `reasons[0]` berisi alasan dari AI; bila layanan AI gagal, otomatis `engine: "v1"`.

### Asisten AI (T-141) — lewat backend ke `ai-service/`
Detail pemetaan: [`integrasi-ai-ds.md`](integrasi-ai-ds.md). Bila `AI_SERVICE_URL` kosong: status `enabled: false`, endpoint POST → 503 `AI_DISABLED`. Layanan AI mati/lambat → 503 `AI_UNAVAILABLE`.

| Method | Endpoint | Body → Respons |
|---|---|---|
| GET | `/assistant/status` | → `{enabled, ok, model_version}` |
| POST | `/assistant/parse-need` | `{text}` (3–500) → `{form:{purpose, type, beginner_friendly, duration, budget}, kebutuhan, field_kosong[], di_luar_konteks, pesan, sumber}` (field tak diketahui = `null`) |
| POST | `/assistant/chat` | `{pesan, riwayat?:[{peran:"customer"\|"asisten", teks}] (maks 10), konteks?, start_at?}` → `{reply, intent, confidence, action, quick_replies[], recommendations[], context, form, off_topic, source, model_version, schedule}` |

- `context`: simpan dari respons dan kirim lagi sebagai `konteks` di pesan berikutnya (server tidak menyimpan percakapan); `null` = percakapan baru.
- `start_at`: diisi setelah customer memilih jadwal (`action: "pilih_tanggal"`). Backend menghitung kamera yang kosong (durasi dari `konteks.kebutuhan.durasi`, jeda 1 jam, jam operasional → 422 `PICKUP_OUTSIDE_HOURS` dsb.).
- `recommendations[]`: `{camera_id, camera_model_id, name, type, image_url, score, in_budget, reason, qty_24h, qty_6h, total_price, start_at}` — harga dari paket website; kamera nonaktif tidak pernah muncul.
- `action`: `none`, `minta_info`, `tampilkan_rekomendasi`, `pilih_tanggal`, `teruskan_ke_admin`.

---

## Dashboard (header `Authorization: Bearer <token>`; 🔒 = owner saja)

| Method | Endpoint | Keterangan |
|---|---|---|
| POST | `/auth/login` | `{email, password}` → `{token, user}` (JWT 12 jam) |
| GET | `/auth/me` | User yang login |
| GET | `/admin/dashboard/summary` | Ringkasan hari ini (F3.2): `counts`, `pickups_today`, `returns_today`, `late_returns` (+ `next_booking`), `unpaid_past_pickup`, `new_today`, `units_available_now` |
| GET 🔒 | `/admin/dashboard/analytics?months=1..24` | Analitik (T-143, default 12 bulan, per tanggal ambil): `totals` (booking, terealisasi, batal, pendapatan, rata-rata nilai/durasi/jarak pesan, customer unik), `monthly[]`, `by_camera[]`, `by_weekday[]`, `by_package[]`, `lead_time[]`. Pendapatan = DIKONFIRMASI + SEDANG_DISEWA + SELESAI |
| GET | `/admin/bookings` | Filter: `status` (koma), `source`, `include_blocks`, `camera_model_id`, `camera_unit_id`, `date_from`, `date_to` (bersinggungan dengan masa sewa), `q` (kode/nama/WA), `flag` (`late`, `unpaid_past_pickup`), `sort` (`start_desc`, `start_asc`, `created_desc`), `page`, `page_size` |
| GET | `/admin/bookings/:id` | Detail + `logs` (riwayat, siapa) + `model_units` |
| POST | `/admin/bookings` | Booking manual: `{type:"booking", camera_model_id, camera_unit_id?, qty_24h, qty_6h, start_at, customer_name, customer_phone, notes?, status?: DIKONFIRMASI\|MENUNGGU_PEMBAYARAN}`; blokir: `{type:"block", camera_unit_id, start_at, end_at, notes?}` |
| PATCH | `/admin/bookings/:id/status` | `{action, deposit_type?, note?}` — `action`: `confirm`, `reject`, `pickup` (wajib `deposit_type`: `ktp\|kartu_pelajar\|ktm\|lainnya`), `complete`, `cancel` (juga untuk hapus blokir) |
| PATCH | `/admin/bookings/:id/extend` | `{extra_hours}` atau `{end_at}` — cek bentrok & jam operasional, tanpa denda |
| PATCH | `/admin/bookings/:id/unit` | `{camera_unit_id}` — unit lain dari model yang sama, cek bentrok |
| GET | `/admin/schedule?from=&to=` | Timeline: `resources` (unit) + `events` (`kind`: `booking`, `block`, `buffer`), maks 31 hari |
| GET | `/admin/options` | Daftar model + paket aktif + unit (untuk form) |
| GET/POST 🔒 | `/admin/cameras` | Daftar lengkap / tambah kamera (`packages[]` wajib, `units[]`) |
| GET/PATCH 🔒 | `/admin/cameras/:id` | Detail / ubah info, `is_active`, `ml_camera_id` (ID kamera di layanan AI, mis. `cam-m10`; unik) |
| PUT 🔒 | `/admin/cameras/:id/packages` | `{packages:[{code, price, is_active}]}` — booking lama tetap memakai snapshot harga |
| PUT 🔒 | `/admin/cameras/:id/scores` | `{scores:{wisuda:5,…}}` skor 1–5 |
| POST 🔒 | `/admin/cameras/:id/images` | multipart `file` (JPG/PNG/WEBP ≤ 3 MB) atau JSON `{url}` |
| PATCH/DELETE 🔒 | `/admin/images/:id` | `{is_primary?, sort_order?, move?: "up"\|"down"}` / hapus (file upload ikut dihapus) |
| POST 🔒 | `/admin/images/:id/replace` | Ganti foto: multipart `file` atau JSON `{url}`; status foto utama & urutan tetap |
| GET 🔒 | `/admin/cameras/:id/sample-photos` | Semua hasil foto customer model ini (termasuk yang disembunyikan) |
| POST 🔒 | `/admin/cameras/:id/sample-photos` | multipart `files` (maks 10, JPG/PNG/WEBP ≤ 3 MB per file) + `caption?`, `credit?`; atau `{url}` |
| PATCH/DELETE 🔒 | `/admin/sample-photos/:id` | `{caption?, credit?, is_published?, move?}` / hapus |

Catatan PATCH: field yang **tidak dikirim** tidak diubah; kirim string kosong `""` untuk mengosongkan kolom teks.
Upload yang gagal (validasi/404) otomatis menghapus file yang sempat tersimpan.
| GET/POST 🔒 | `/admin/units` | Daftar / tambah unit |
| PATCH/DELETE 🔒 | `/admin/units/:id` | Ubah (respons berisi `affected_bookings` bila unit dinonaktifkan) / hapus (409 bila punya riwayat) |
| GET/PUT 🔒 | `/admin/settings` | `buffer_minutes`, `open_time`, `close_time`, `slot_interval_minutes` (15/30/60), `max_unpaid_per_phone`, `max_duration_hours`, `bank_info` |
| GET/POST 🔒 | `/admin/users` | Daftar / tambah akun karyawan |
| PATCH 🔒 | `/admin/users/:id` | `{name?, is_active?, password?}` — nonaktif langsung memutus sesi & socket |

### Transisi status (T-066)

```
MENUNGGU_PEMBAYARAN → DIKONFIRMASI | DITOLAK | DIBATALKAN | KEDALUWARSA (sistem, lewat 23.59 WIB hari H)
DIKONFIRMASI        → SEDANG_DISEWA (wajib jenis jaminan) | DIBATALKAN
SEDANG_DISEWA       → SELESAI
BLOKIR              → DIBATALKAN (hapus blokir)
```
"Terlambat" bukan status: `status = SEDANG_DISEWA` dan sekarang > `end_at` (`is_late` di respons).

---

## Real-time (Socket.IO, path `/socket.io`)

| Namespace | Auth | Event masuk ke klien |
|---|---|---|
| `/admin` | `auth: { token }` (JWT) | `ready`, `booking:created`, `booking:updated` (ada `action`, `actor_id`), `booking:late`, `availability:changed` |
| `/` (publik) | — | `availability:changed` `{camera_model_id, start_at, end_at, reason}` (tanpa data customer), `booking:status` |

Klien publik memantau status booking-nya dengan `emit('track:subscribe', {code, phone_last4}, ack)` → `ack({ok})`.
Bila socket putus, dashboard otomatis polling tiap 5 detik (T-101).

## Penjadwal (cron, tiap 5 menit WIB)

- Booking `MENUNGGU_PEMBAYARAN` yang lewat `expires_at` → `KEDALUWARSA` (log oleh "Sistem").
- `SEDANG_DISEWA` yang lewat `end_at` → event `booking:late` (sekali per booking; lagi bila sudah diperpanjang lalu telat lagi).
- Query bentrok sudah mengabaikan booking belum bayar yang lewat batas meski cron belum jalan (A-02).
