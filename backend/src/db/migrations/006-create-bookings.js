// T-016 — ERD 3.7, R1, R2, R8 (source 'block' sesuai ERD, analysis A-01)
export async function up({ query }) {
  await query(`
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
      CONSTRAINT chk_min_package CHECK (status = 'BLOKIR' OR source = 'block' OR qty_24h + qty_6h >= 1),
      CONSTRAINT fk_bookings_unit FOREIGN KEY (camera_unit_id)
        REFERENCES camera_units(id) ON DELETE RESTRICT,
      CONSTRAINT fk_bookings_user FOREIGN KEY (created_by)
        REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_unit_schedule (camera_unit_id, status, start_at, end_at),
      INDEX idx_status_expires (status, expires_at),
      INDEX idx_start (start_at),
      INDEX idx_phone (customer_phone)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export async function down({ query }) {
  await query('DROP TABLE IF EXISTS bookings');
}
