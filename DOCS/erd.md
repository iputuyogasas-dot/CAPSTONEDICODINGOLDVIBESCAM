# ERD — Website Penyewaan Kamera Oldvibescam

> Turunan dari `prd.md` v1.2 (bagian 10 Model Data). Database: **MySQL 8**, zona waktu **WIB (+07:00)**.

---

## 1. Diagram

```mermaid
erDiagram
    users ||--o{ bookings : "membuat (booking manual)"
    users ||--o{ booking_status_logs : "mengubah status"
    camera_models ||--o{ camera_images : "punya foto"
    camera_models ||--|{ camera_packages : "punya paket harga"
    camera_models ||--|{ camera_units : "punya unit fisik"
    camera_models ||--o{ camera_purpose_scores : "dinilai untuk"
    purpose_tags ||--o{ camera_purpose_scores : "dipakai di"
    camera_units ||--o{ bookings : "disewa lewat"
    bookings ||--o{ booking_status_logs : "riwayat status"

    users {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        enum role "owner | staff"
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    camera_models {
        int id PK
        varchar name UK
        varchar brand
        enum type "mirrorless | digicam | instant"
        decimal resolution_mp
        varchar sensor
        varchar video_capability
        text description
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    camera_images {
        int id PK
        int camera_model_id FK
        varchar url
        boolean is_primary
        int sort_order
    }

    camera_packages {
        int id PK
        int camera_model_id FK
        enum code "6h | 24h"
        int duration_hours
        int price
        boolean is_active
    }

    camera_units {
        int id PK
        int camera_model_id FK
        varchar unit_code UK
        varchar color
        varchar condition_note
        enum status "active | maintenance | inactive"
    }

    purpose_tags {
        int id PK
        varchar name
        varchar slug UK
    }

    camera_purpose_scores {
        int camera_model_id PK, FK
        int purpose_tag_id PK, FK
        tinyint score "1-5"
    }

    bookings {
        bigint id PK
        varchar booking_code UK
        int camera_unit_id FK
        int qty_24h
        int qty_6h
        int price_24h_snapshot
        int price_6h_snapshot
        int total_price
        varchar customer_name
        varchar customer_phone
        text notes
        datetime start_at
        datetime end_at
        enum status
        enum source "web | manual | block"
        datetime expires_at
        enum deposit_type "ktp | kartu_pelajar | ktm | lainnya"
        datetime picked_up_at
        datetime returned_at
        int created_by FK
        datetime created_at
        datetime updated_at
    }

    booking_status_logs {
        bigint id PK
        bigint booking_id FK
        varchar from_status
        varchar to_status
        varchar note
        int changed_by FK
        datetime changed_at
    }

    settings {
        varchar key PK
        varchar value
        datetime updated_at
    }
```

---

## 2. Ringkasan Relasi

| Relasi | Kardinalitas | Keterangan |
|---|---|---|
| `camera_models` → `camera_units` | 1 : 1..N | Satu model punya minimal satu unit fisik (Canon M10 punya 2: putih & hitam). |
| `camera_models` → `camera_packages` | 1 : 1..2 | Paket `24h` wajib; paket `6h` hanya untuk Canon M10 & Fujifilm X-A3. Unik per (model, code). |
| `camera_models` → `camera_images` | 1 : 0..N | Galeri foto katalog. |
| `camera_models` ↔ `purpose_tags` | N : M via `camera_purpose_scores` | Skor kecocokan 1–5 untuk sistem rekomendasi. |
| `camera_units` → `bookings` | 1 : 0..N | **Booking menempel ke unit, bukan ke model.** Ini kunci pencegahan bentrok. |
| `bookings` → `booking_status_logs` | 1 : 0..N | Jejak audit perubahan status. |
| `users` → `bookings` | 1 : 0..N (opsional) | Diisi hanya untuk booking manual / blokir oleh owner/karyawan. Booking dari web = `NULL`. |
| `users` → `booking_status_logs` | 1 : 0..N (opsional) | `NULL` bila diubah sistem (cron kedaluwarsa). |
| `settings` | — | Tabel key-value, tidak berelasi. |

---

## 3. Kamus Data

### 3.1 `users` — akun dashboard
| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | INT UNSIGNED AI | ✗ | PK |
| name | VARCHAR(100) | ✗ | |
| email | VARCHAR(150) | ✗ | UNIQUE, dipakai login |
| password_hash | VARCHAR(255) | ✗ | bcrypt |
| role | ENUM('owner','staff') | ✗ | Hak akses (PRD 5.1) |
| is_active | BOOLEAN | ✗ | Default TRUE; nonaktif = tidak bisa login |
| created_at / updated_at | DATETIME | ✗ | |

### 3.2 `camera_models` — model kamera di katalog
| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | INT UNSIGNED AI | ✗ | PK |
| name | VARCHAR(100) | ✗ | UNIQUE, mis. "Canon EOS M10" |
| brand | VARCHAR(50) | ✗ | Canon, Fujifilm, Sony, Nikon |
| type | ENUM('mirrorless','digicam','instant') | ✗ | |
| resolution_mp | DECIMAL(4,1) | ✓ | Megapiksel |
| sensor | VARCHAR(100) | ✓ | |
| video_capability | VARCHAR(100) | ✓ | mis. "Full HD 30fps" |
| description | TEXT | ✓ | |
| is_active | BOOLEAN | ✗ | Model nonaktif tidak tampil di katalog |

### 3.3 `camera_images`
| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | INT UNSIGNED AI | ✗ | PK |
| camera_model_id | INT UNSIGNED | ✗ | FK → camera_models, ON DELETE CASCADE |
| url | VARCHAR(500) | ✗ | |
| is_primary | BOOLEAN | ✗ | Foto utama di kartu katalog |
| sort_order | INT | ✗ | Urutan galeri |

### 3.4 `camera_packages` — harga per paket
| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | INT UNSIGNED AI | ✗ | PK |
| camera_model_id | INT UNSIGNED | ✗ | FK → camera_models |
| code | ENUM('6h','24h') | ✗ | UNIQUE bersama `camera_model_id` |
| duration_hours | TINYINT UNSIGNED | ✗ | 6 atau 24 |
| price | INT UNSIGNED | ✗ | Rupiah, tanpa desimal |
| is_active | BOOLEAN | ✗ | |

### 3.5 `camera_units` — unit fisik (total 8)
| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | INT UNSIGNED AI | ✗ | PK |
| camera_model_id | INT UNSIGNED | ✗ | FK → camera_models |
| unit_code | VARCHAR(30) | ✗ | UNIQUE, mis. `M10-PUTIH` |
| color | VARCHAR(30) | ✓ | Info internal; customer tidak memilih |
| condition_note | VARCHAR(255) | ✓ | |
| status | ENUM('active','maintenance','inactive') | ✗ | Hanya `active` yang dipilih sistem |

### 3.6 `purpose_tags` & `camera_purpose_scores` — data rekomendasi
| Tabel.Kolom | Tipe | Keterangan |
|---|---|---|
| purpose_tags.id | INT UNSIGNED AI | PK |
| purpose_tags.name | VARCHAR(60) | mis. "Wisuda" |
| purpose_tags.slug | VARCHAR(60) | UNIQUE, mis. `wisuda` |
| camera_purpose_scores.camera_model_id | INT UNSIGNED | PK, FK |
| camera_purpose_scores.purpose_tag_id | INT UNSIGNED | PK, FK |
| camera_purpose_scores.score | TINYINT UNSIGNED | 1–5 (CHECK) |

### 3.7 `bookings` — inti sistem
| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | BIGINT UNSIGNED AI | ✗ | PK |
| booking_code | VARCHAR(30) | ✗ | UNIQUE, format `OVC-YYYYMMDD-NNNN` |
| camera_unit_id | INT UNSIGNED | ✗ | FK → camera_units (ON DELETE RESTRICT) |
| qty_24h | TINYINT UNSIGNED | ✗ | Jumlah paket 24 jam |
| qty_6h | TINYINT UNSIGNED | ✗ | Jumlah paket 6 jam |
| price_24h_snapshot | INT UNSIGNED | ✓ | Harga paket saat dipesan (agar riwayat tidak berubah saat harga diubah) |
| price_6h_snapshot | INT UNSIGNED | ✓ | Idem |
| total_price | INT UNSIGNED | ✗ | `qty_24h × price_24h_snapshot + qty_6h × price_6h_snapshot` |
| customer_name | VARCHAR(100) | ✓ | Wajib untuk `web`/`manual`; `NULL` untuk blokir. **Data dummy saat pengujian.** |
| customer_phone | VARCHAR(20) | ✓ | Idem; 4 digit akhir untuk cek status |
| notes | TEXT | ✓ | Catatan customer / alasan blokir |
| start_at | DATETIME | ✗ | Jam ambil (WIB) |
| end_at | DATETIME | ✗ | Jam kembali (WIB); bisa diperpanjang |
| status | ENUM(lihat bagian 4) | ✗ | |
| source | ENUM('web','manual','block') | ✗ | `block` = unit diblokir (servis) |
| expires_at | DATETIME | ✓ | 23:59:59 WIB pada tanggal `start_at`, hanya untuk `MENUNGGU_PEMBAYARAN` |
| deposit_type | ENUM('ktp','kartu_pelajar','ktm','lainnya') | ✓ | Diisi saat "Tandai Diambil". **Tanpa nomor/foto identitas.** |
| picked_up_at | DATETIME | ✓ | Waktu aktual pengambilan |
| returned_at | DATETIME | ✓ | Waktu aktual pengembalian |
| created_by | INT UNSIGNED | ✓ | FK → users; `NULL` untuk booking web |
| created_at / updated_at | DATETIME | ✗ | |

### 3.8 `booking_status_logs`
| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | BIGINT UNSIGNED AI | ✗ | PK |
| booking_id | BIGINT UNSIGNED | ✗ | FK → bookings, ON DELETE CASCADE |
| from_status | VARCHAR(30) | ✓ | `NULL` saat booking dibuat |
| to_status | VARCHAR(30) | ✗ | |
| note | VARCHAR(255) | ✓ | mis. "Perpanjang 2 jam", "Pindah ke M10-HITAM" |
| changed_by | INT UNSIGNED | ✓ | FK → users; `NULL` = sistem |
| changed_at | DATETIME | ✗ | |

### 3.9 `settings`
| key | Nilai default | Keterangan |
|---|---|---|
| `buffer_minutes` | `60` | Jeda antar sewa per unit |
| `open_time` | `06:00` | Jam operasional mulai |
| `close_time` | `24:00` | Jam operasional selesai |
| `slot_interval_minutes` | `30` | Interval pilihan jam ambil |
| `max_unpaid_per_phone` | `3` | Batas booking belum dibayar per nomor WA |
| `timezone` | `Asia/Jakarta` | |
| `bank_info` | *(diisi owner)* | Instruksi transfer |

---

## 4. Status Booking

| Status | Menahan unit? | Masuk ke status ini saat |
|---|---|---|
| `MENUNGGU_PEMBAYARAN` | ✅ | Booking web dibuat |
| `DIKONFIRMASI` | ✅ | Owner/karyawan konfirmasi transfer (booking manual bisa langsung di sini) |
| `SEDANG_DISEWA` | ✅ | Tandai Diambil (+ `deposit_type`, `picked_up_at`) |
| `BLOKIR` | ✅ | Unit diblokir untuk servis (`source = block`) |
| `SELESAI` | ❌ | Tandai Selesai (+ `returned_at`) |
| `DITOLAK` | ❌ | Ditolak owner/karyawan |
| `DIBATALKAN` | ❌ | Dibatalkan |
| `KEDALUWARSA` | ❌ | Cron: `NOW() > expires_at` dan masih `MENUNGGU_PEMBAYARAN` |

"Terlambat" **bukan status**, melainkan kondisi turunan: `status = 'SEDANG_DISEWA' AND NOW() > end_at`.

---

## 5. Aturan Integritas

| # | Aturan | Ditegakkan di |
|---|---|---|
| R1 | `end_at > start_at` | CHECK constraint |
| R2 | Minimal 1 paket untuk booking customer: `qty_24h + qty_6h >= 1` (kecuali `BLOKIR`) | CHECK constraint |
| R3 | `end_at = start_at + (qty_24h × 24 + qty_6h × 6) jam` (kecuali diperpanjang/blokir) | Backend |
| R4 | `qty_6h > 0` hanya jika model punya paket `6h` aktif | Backend |
| R5 | Jam `start_at` dan `end_at` berada di 06:00–24:00 WIB | Backend |
| R6 | **Tidak bentrok** dengan booking lain di unit yang sama (lihat query di bawah) | Backend, dalam transaksi + `SELECT ... FOR UPDATE` pada baris `camera_units` |
| R7 | Satu paket per (model, code) | UNIQUE `(camera_model_id, code)` |
| R8 | Unit yang punya riwayat booking tidak boleh dihapus, hanya di-nonaktifkan | FK `ON DELETE RESTRICT` |
| R9 | Skor rekomendasi 1–5 | CHECK constraint |

**Query cek bentrok (R6):**
```sql
-- :unit_id, :start_new, :end_new, :buffer (menit), :exclude_id (NULL kalau booking baru)
SELECT id
FROM bookings
WHERE camera_unit_id = :unit_id
  AND status IN ('MENUNGGU_PEMBAYARAN','DIKONFIRMASI','SEDANG_DISEWA','BLOKIR')
  AND (:exclude_id IS NULL OR id <> :exclude_id)
  AND :start_new < DATE_ADD(end_at, INTERVAL :buffer MINUTE)
  AND DATE_ADD(:end_new, INTERVAL :buffer MINUTE) > start_at
LIMIT 1;
-- ada baris = bentrok → tolak
```

**Urutan transaksi saat membuat booking:**
```sql
START TRANSACTION;
SELECT id FROM camera_units WHERE id = :unit_id AND status = 'active' FOR UPDATE; -- kunci unit
-- jalankan query cek bentrok; jika ada hasil → ROLLBACK
INSERT INTO bookings (...) VALUES (...);
INSERT INTO booking_status_logs (...) VALUES (...);
COMMIT;
```
Untuk model dengan beberapa unit (Canon M10), backend mencoba unit satu per satu dan memakai unit pertama yang lolos.

---

## 6. DDL MySQL 8

```sql
SET time_zone = '+07:00';

CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('owner','staff') NOT NULL DEFAULT 'staff',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE camera_models (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name             VARCHAR(100) NOT NULL UNIQUE,
  brand            VARCHAR(50)  NOT NULL,
  type             ENUM('mirrorless','digicam','instant') NOT NULL,
  resolution_mp    DECIMAL(4,1) NULL,
  sensor           VARCHAR(100) NULL,
  video_capability VARCHAR(100) NULL,
  description      TEXT NULL,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE camera_images (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  camera_model_id INT UNSIGNED NOT NULL,
  url             VARCHAR(500) NOT NULL,
  is_primary      BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order      INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_images_model FOREIGN KEY (camera_model_id)
    REFERENCES camera_models(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE camera_packages (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  camera_model_id INT UNSIGNED NOT NULL,
  code            ENUM('6h','24h') NOT NULL,
  duration_hours  TINYINT UNSIGNED NOT NULL,
  price           INT UNSIGNED NOT NULL,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE KEY uq_model_code (camera_model_id, code),
  CONSTRAINT fk_packages_model FOREIGN KEY (camera_model_id)
    REFERENCES camera_models(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE camera_units (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  camera_model_id INT UNSIGNED NOT NULL,
  unit_code       VARCHAR(30) NOT NULL UNIQUE,
  color           VARCHAR(30) NULL,
  condition_note  VARCHAR(255) NULL,
  status          ENUM('active','maintenance','inactive') NOT NULL DEFAULT 'active',
  CONSTRAINT fk_units_model FOREIGN KEY (camera_model_id)
    REFERENCES camera_models(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE purpose_tags (
  id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  slug VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE camera_purpose_scores (
  camera_model_id INT UNSIGNED NOT NULL,
  purpose_tag_id  INT UNSIGNED NOT NULL,
  score           TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (camera_model_id, purpose_tag_id),
  CONSTRAINT chk_score CHECK (score BETWEEN 1 AND 5),
  CONSTRAINT fk_scores_model FOREIGN KEY (camera_model_id)
    REFERENCES camera_models(id) ON DELETE CASCADE,
  CONSTRAINT fk_scores_tag FOREIGN KEY (purpose_tag_id)
    REFERENCES purpose_tags(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE bookings (
  id                 BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_code       VARCHAR(30) NOT NULL UNIQUE,
  camera_unit_id     INT UNSIGNED NOT NULL,
  qty_24h            TINYINT UNSIGNED NOT NULL DEFAULT 0,
  qty_6h             TINYINT UNSIGNED NOT NULL DEFAULT 0,
  price_24h_snapshot INT UNSIGNED NULL,
  price_6h_snapshot  INT UNSIGNED NULL,
  total_price        INT UNSIGNED NOT NULL DEFAULT 0,
  customer_name      VARCHAR(100) NULL,
  customer_phone     VARCHAR(20)  NULL,
  notes              TEXT NULL,
  start_at           DATETIME NOT NULL,
  end_at             DATETIME NOT NULL,
  status             ENUM('MENUNGGU_PEMBAYARAN','DIKONFIRMASI','SEDANG_DISEWA','SELESAI',
                          'DITOLAK','DIBATALKAN','KEDALUWARSA','BLOKIR')
                     NOT NULL DEFAULT 'MENUNGGU_PEMBAYARAN',
  source             ENUM('web','manual','block') NOT NULL DEFAULT 'web',
  expires_at         DATETIME NULL,
  deposit_type       ENUM('ktp','kartu_pelajar','ktm','lainnya') NULL,
  picked_up_at       DATETIME NULL,
  returned_at        DATETIME NULL,
  created_by         INT UNSIGNED NULL,
  created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_time_range CHECK (end_at > start_at),
  CONSTRAINT chk_min_package CHECK (status = 'BLOKIR' OR qty_24h + qty_6h >= 1),
  CONSTRAINT fk_bookings_unit FOREIGN KEY (camera_unit_id)
    REFERENCES camera_units(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_user FOREIGN KEY (created_by)
    REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_unit_schedule (camera_unit_id, status, start_at, end_at),
  INDEX idx_status_expires (status, expires_at),
  INDEX idx_start (start_at),
  INDEX idx_phone (customer_phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE booking_status_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id  BIGINT UNSIGNED NOT NULL,
  from_status VARCHAR(30) NULL,
  to_status   VARCHAR(30) NOT NULL,
  note        VARCHAR(255) NULL,
  changed_by  INT UNSIGNED NULL,
  changed_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_logs_booking FOREIGN KEY (booking_id)
    REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_logs_user FOREIGN KEY (changed_by)
    REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_logs_booking (booking_id, changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE settings (
  `key`      VARCHAR(50) PRIMARY KEY,
  `value`    VARCHAR(500) NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

---

## 7. Seed Data Awal [UMKM]

```sql
INSERT INTO camera_models (id, name, brand, type) VALUES
  (1, 'Canon EOS M10',            'Canon',    'mirrorless'),
  (2, 'Fujifilm X-A3',            'Fujifilm', 'mirrorless'),
  (3, 'Canon IXUS 125 HS',        'Canon',    'digicam'),
  (4, 'Canon IXUS 230 HS',        'Canon',    'digicam'),
  (5, 'Sony Cyber-shot DSC-W810', 'Sony',     'digicam'),
  (6, 'Fujifilm Instax Mini Evo', 'Fujifilm', 'instant'),
  (7, 'Nikon Coolpix S6400',      'Nikon',    'digicam');

INSERT INTO camera_packages (camera_model_id, code, duration_hours, price) VALUES
  (1, '6h', 6, 50000), (1, '24h', 24, 90000),
  (2, '6h', 6, 50000), (2, '24h', 24, 90000),
  (3, '24h', 24, 45000),
  (4, '24h', 24, 45000),
  (5, '24h', 24, 40000),
  (6, '24h', 24, 50000),
  (7, '24h', 24, 45000);

INSERT INTO camera_units (camera_model_id, unit_code, color) VALUES
  (1, 'M10-PUTIH', 'putih'),
  (1, 'M10-HITAM', 'hitam'),
  (2, 'XA3-01', NULL),
  (3, 'IXUS125-01', NULL),
  (4, 'IXUS230-01', NULL),
  (5, 'W810-01', NULL),
  (6, 'INSTAXEVO-01', NULL),
  (7, 'COOLPIXS6400-01', NULL);

INSERT INTO purpose_tags (name, slug) VALUES
  ('Wisuda', 'wisuda'),
  ('Acara sekolah', 'acara-sekolah'),
  ('Kegiatan kampus', 'kegiatan-kampus'),
  ('Konser', 'konser'),
  ('Travel', 'travel'),
  ('Konten / vlog', 'konten-vlog'),
  ('Daily / vintage vibes', 'vintage'),
  ('Foto instan / cetak langsung', 'foto-instan');

INSERT INTO settings (`key`, `value`) VALUES
  ('buffer_minutes', '60'),
  ('open_time', '06:00'),
  ('close_time', '24:00'),
  ('slot_interval_minutes', '30'),
  ('max_unpaid_per_phone', '3'),
  ('timezone', 'Asia/Jakarta'),
  ('bank_info', '-');

-- users: 1 owner + 1 karyawan, password di-hash dengan bcrypt oleh script seed backend
-- camera_purpose_scores: diisi tim DS/AE bersama owner (7 model × 8 tag)
-- spesifikasi (resolution_mp, sensor, video_capability) & foto: dilengkapi dari IG Oldvibescam / situs resmi produsen
```

---

## 8. Catatan Implementasi (perubahan dari ERD awal)

Perubahan berikut ditemukan saat implementasi & pengujian, sudah ada di migrasi `backend/src/db/migrations/`.

### 8.1 Tabel baru `booking_code_counters` (migrasi 009)

| Kolom | Tipe | Keterangan |
|---|---|---|
| prefix | VARCHAR(10) | `OVC` (booking) atau `BLK` (blokir) — PK bersama `code_date` |
| code_date | CHAR(8) | `YYYYMMDD` (tanggal dibuat, WIB) |
| last_seq | INT UNSIGNED | Nomor urut terakhir |

**Alasan:** uji konkurensi menemukan `ER_LOCK_DEADLOCK` saat kode `OVC-YYYYMMDD-NNNN` dibuat dengan `MAX()+1` lalu disisipkan ke kolom UNIQUE oleh beberapa transaksi bersamaan. Sekarang transaksi booking mengunci baris counter (`SELECT … FOR UPDATE`) **setelah** mengunci unit, sehingga urutan kunci selalu `camera_units` → `booking_code_counters` (bebas deadlock, nomor tanpa bolong karena ikut rollback).

Urutan transaksi pembuatan booking menjadi:

```sql
-- di luar transaksi (sekali per hari): INSERT IGNORE INTO booking_code_counters (prefix, code_date, last_seq) VALUES ('OVC', :hari_ini, 0);
START TRANSACTION;                                   -- READ COMMITTED
SELECT id FROM camera_units WHERE id = :unit_id AND status = 'active' FOR UPDATE;
-- query cek bentrok R6 (+ abaikan MENUNGGU_PEMBAYARAN yang lewat expires_at, analysis A-02)
SELECT last_seq FROM booking_code_counters WHERE prefix = 'OVC' AND code_date = :hari_ini FOR UPDATE;
UPDATE booking_code_counters SET last_seq = last_seq + 1 WHERE …;
INSERT INTO bookings (...);
INSERT INTO booking_status_logs (...);
COMMIT;                                              -- event real-time dikirim setelah commit
```

### 8.2 CHECK `chk_min_package`

ERD: `status = 'BLOKIR' OR qty_24h + qty_6h >= 1` → blokir (qty 0) tidak bisa dihapus (`BLOKIR → DIBATALKAN` melanggar CHECK).
Implementasi: `status = 'BLOKIR' OR source = 'block' OR qty_24h + qty_6h >= 1`.

### 8.3 Setting tambahan

| key | default | Keterangan |
|---|---|---|
| `max_duration_hours` | `168` | Batas total durasi sewa (analysis A-07, perlu konfirmasi owner) |

### 8.4 Log "terlambat"

Deteksi terlambat (cron) menulis baris `booking_status_logs` dengan `from_status = to_status = 'SEDANG_DISEWA'` dan `note = 'Terlambat dikembalikan (terdeteksi sistem)'`, sehingga notifikasi terlambat hanya dikirim sekali per booking (dan lagi bila sudah diperpanjang lalu terlambat lagi). Perpanjangan & pindah unit juga dicatat sebagai log dengan status sama + `note`.

### 8.5 Tabel baru `camera_sample_photos` (migrasi 010) — hasil foto customer

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | INT UNSIGNED AI | PK |
| camera_model_id | INT UNSIGNED | FK → camera_models, ON DELETE CASCADE |
| url | VARCHAR(500) | `/uploads/samples/…` atau URL https |
| caption | VARCHAR(200) NULL | mis. "Wisuda UNUD, sore hari" |
| credit | VARCHAR(100) NULL | mis. akun IG customer (hanya dengan persetujuan customer) |
| is_published | BOOLEAN | Hanya `TRUE` yang tampil ke publik |
| sort_order | INT | Urutan tampil (foto baru di depan) |
| created_by | INT UNSIGNED NULL | FK → users, ON DELETE SET NULL |
| created_at | DATETIME | |

Relasi: `camera_models` 1 : 0..N `camera_sample_photos`. Terpisah dari `camera_images` (foto produk untuk katalog).
