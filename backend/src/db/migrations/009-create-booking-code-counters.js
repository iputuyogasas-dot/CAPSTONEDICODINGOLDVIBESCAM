/**
 * Counter nomor urut kode booking per prefix per hari (OVC-YYYYMMDD-NNNN).
 *
 * Ditambahkan setelah uji konkurensi (T-124): pembuatan kode dengan MAX()+1 lalu
 * INSERT ke kolom UNIQUE memicu ER_LOCK_DEADLOCK saat banyak booking (unit berbeda)
 * dibuat bersamaan. Dengan counter, transaksi booking mengunci baris counter
 * (SELECT ... FOR UPDATE) setelah mengunci unit -> urutan kunci selalu sama -> tanpa deadlock.
 */
export async function up({ query }) {
  await query(`
    CREATE TABLE booking_code_counters (
      prefix     VARCHAR(10) NOT NULL,
      code_date  CHAR(8)     NOT NULL,
      last_seq INT UNSIGNED NOT NULL DEFAULT 0,
      PRIMARY KEY (prefix, code_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Lanjutkan nomor dari booking yang sudah ada
  await query(`
    INSERT INTO booking_code_counters (prefix, code_date, last_seq)
    SELECT SUBSTRING_INDEX(booking_code, '-', 1),
           SUBSTRING_INDEX(SUBSTRING_INDEX(booking_code, '-', 2), '-', -1),
           MAX(CAST(SUBSTRING_INDEX(booking_code, '-', -1) AS UNSIGNED))
    FROM bookings
    GROUP BY 1, 2`);
}

export async function down({ query }) {
  await query('DROP TABLE IF EXISTS booking_code_counters');
}
